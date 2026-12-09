import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { calculateTotals } from '../lib/money.js';

const router = Router();

const createOrderSchema = z.object({
  clientId: z.number().int().positive().optional(),
  client: z
    .object({
      name: z.string().min(1),
      phone: z.string().min(1),
      email: z.string().email().optional(),
      address: z.string().optional(),
    })
    .optional(),
  brand: z.enum(['BEADS', 'SHOES', 'OTHER']),
  items: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: z.number().int().positive(),
        unitPrice: z.number().int().nonnegative(),
      })
    )
    .min(1),
  discountLabel: z.string().optional(),
  discountType: z.enum(['PERCENT', 'FIXED']).optional(),
  discountValue: z.number().int().nonnegative().default(0),
  depositPercent: z.number().int().min(0).max(100).default(75),
  estimatedReadyAt: z.coerce.date().optional(),
  notes: z.string().optional(),
});

const paymentSchema = z.object({
  amount: z.number().int().positive(),
  method: z.string().optional(),
  reference: z.string().optional(),
  note: z.string().optional(),
  paidAt: z.coerce.date().optional(),
});

router.post('/', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order data', issues: parsed.error.issues });
  }
  const data = parsed.data;

  if (!data.clientId && !data.client) {
    return res.status(400).json({ error: 'Provide either clientId or client details' });
  }
  if (data.discountType === 'PERCENT' && data.discountValue > 100) {
    return res.status(400).json({ error: 'Percentage discount cannot exceed 100' });
  }

  const order = await prisma.$transaction(async (tx) => {
    const clientId = data.clientId ?? (await tx.client.create({ data: data.client })).id;

    const created = await tx.order.create({
      data: {
        invoiceNumber: `TEMP-${crypto.randomUUID()}`,
        clientId,
        brand: data.brand,
        depositPercent: data.depositPercent,
        discountLabel: data.discountLabel,
        discountType: data.discountType,
        discountValue: data.discountValue,
        estimatedReadyAt: data.estimatedReadyAt,
        notes: data.notes,
        items: { create: data.items },
      },
    });

    return tx.order.update({
      where: { id: created.id },
      data: { invoiceNumber: `INV-${String(created.id).padStart(4, '0')}` },
      include: { client: true, items: true, payments: true },
    });
  });

  const totals = calculateTotals(order);
  res.status(201).json({ order, totals });
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid order id' });

  const order = await prisma.order.findUnique({
    where: { id },
    include: { client: true, items: true, payments: { orderBy: { paidAt: 'asc' } } },
  });
  if (!order) return res.status(404).json({ error: 'Order not found' });

  res.json({ order, totals: calculateTotals(order) });
});

router.post('/:id/payments', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid order id' });

  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment data', issues: parsed.error.issues });
  }

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      include: { items: true, payments: true },
    });
    if (!order) return { error: 'Order not found', code: 404 };

    const before = calculateTotals(order);
    if (parsed.data.amount > before.outstanding) {
      return { error: 'Payment is more than the outstanding balance', code: 400 };
    }

    const type = before.paid >= before.deposit ? 'BALANCE' : 'DEPOSIT';
    await tx.payment.create({ data: { ...parsed.data, orderId: id, type } });

    const paid = before.paid + parsed.data.amount;
    let status = order.status;
    if (paid >= before.total) {
      if (status === "AWAITING_DEPOSIT" || status === "IN_PRODUCTION")
        status = "PAID_IN_FULL";
    } else if (paid >= before.deposit && status === "AWAITING_DEPOSIT") {
      status = "IN_PRODUCTION";
    }

    const updated = await tx.order.update({
      where: { id },
      data: { status },
      include: { client: true, items: true, payments: { orderBy: { paidAt: 'asc' } } },
    });
    return { order: updated };
  });

  if (result.error) return res.status(result.code).json({ error: result.error });
  res.status(201).json({ order: result.order, totals: calculateTotals(result.order) });
});

router.get('/', async (req, res) => {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    include: { client: true, items: true, payments: true },
  });

  res.json(
    orders.map((order) => ({
      id: order.id,
      invoiceNumber: order.invoiceNumber,
      publicId: order.publicId,
      clientName: order.client.name,
      brand: order.brand,
      status: order.status,
      estimatedReadyAt: order.estimatedReadyAt,
      createdAt: order.createdAt,
      totals: calculateTotals(order),
    }))
  );
});

router.patch('/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid order id' });

  const parsed = z.object({ status: z.enum(['READY', 'DELIVERED']) }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Status must be READY or DELIVERED' });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, payments: true },
  });
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const totals = calculateTotals(order);
  const { status } = parsed.data;

  if (order.status === 'AWAITING_DEPOSIT') {
    return res.status(400).json({ error: 'Deposit not received yet. No work can start.' });
  }
  if (status === 'DELIVERED' && totals.outstanding > 0) {
    return res.status(400).json({ error: 'Goods are held until the full payment is made.' });
  }

  const updated = await prisma.order.update({
    where: { id },
    data: { status },
  });
  res.json({ id: updated.id, status: updated.status });
});

export default router;