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

  const totals = calculateTotals({ ...order, items: order.items, payments: order.payments });
  res.status(201).json({ order, totals });
});

export default router;