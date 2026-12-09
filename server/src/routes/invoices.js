import { Router } from 'express';
import { prisma } from '../db.js';
import { calculateTotals } from '../lib/money.js';
import { getBusiness } from '../config/business.js';

const router = Router();

router.get('/:publicId', async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { publicId: req.params.publicId },
    include: {
      client: true,
      items: true,
      payments: { orderBy: { paidAt: 'asc' } },
    },
  });

  if (!order) {
    return res.status(404).json({ error: 'Invoice not found' });
  }

  const totals = calculateTotals(order);
  

  res.json({
    invoiceNumber: order.invoiceNumber,
    business: getBusiness(),
    brand: order.brand,
    status: order.status,
    updatedAt: order.updatedAt,
    issuedAt: order.createdAt,
    estimatedReadyAt: order.estimatedReadyAt,
    client: { name: order.client.name, address: order.client.address },
    items: order.items.map(({ description, quantity, unitPrice }) => ({
      description,
      quantity,
      unitPrice,
      lineTotal: quantity * unitPrice,
    })),
    discount: {
      label: order.discountLabel,
      type: order.discountType,
      value: order.discountValue,
    },
    depositPercent: order.depositPercent,
    payments: order.payments.map(({ amount, type, paidAt }) => ({ amount, type, paidAt })),
    totals,
  });
});

export default router;