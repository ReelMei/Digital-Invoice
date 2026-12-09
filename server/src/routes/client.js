import { Router } from 'express';
import { prisma } from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  const search = String(req.query.search || '').trim();
  if (search.length < 2) return res.json([]);

  const clients = await prisma.client.findMany({
    where: {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ],
    },
    include: { _count: { select: { orders: true } } },
    orderBy: { createdAt: 'desc' },
    take: 8,
  });

  res.json(
    clients.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      orderCount: c._count.orders,
    }))
  );
});

export default router;