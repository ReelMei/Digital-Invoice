import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';

const router = Router();

const draftSchema = z.object({
  title: z.string().trim().max(200).optional(),
  data: z.record(z.string(), z.unknown()),
});

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid draft id' });
    return null;
  }
  return id;
}

router.get('/', async (req, res) => {
  try {
    const drafts = await prisma.draft.findMany({
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, updatedAt: true },
    });
    res.json(drafts);
  } catch (err) {
    console.error('Could not list drafts:', err);
    res.status(500).json({ error: 'Could not load drafts. Database migration may be pending.' });
  }
});

router.get('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  try {
    const draft = await prisma.draft.findUnique({ where: { id } });
    if (!draft) return res.status(404).json({ error: 'Draft not found' });
    res.json(draft);
  } catch (err) {
    console.error('Could not load draft:', err);
    res.status(500).json({ error: 'Could not load this draft. Database migration may be pending.' });
  }
});

router.post('/', async (req, res) => {
  const parsed = draftSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid draft data' });

  try {
    const draft = await prisma.draft.create({
      data: { title: parsed.data.title || null, data: parsed.data.data },
    });
    res.status(201).json(draft);
  } catch (err) {
    console.error('Could not create draft:', err);
    res.status(500).json({ error: 'Could not save draft. Database migration may be pending.' });
  }
});

router.put('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const parsed = draftSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid draft data' });

  try {
    const existing = await prisma.draft.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Draft not found' });

    const draft = await prisma.draft.update({
      where: { id },
      data: { title: parsed.data.title || null, data: parsed.data.data },
    });
    res.json(draft);
  } catch (err) {
    console.error('Could not update draft:', err);
    res.status(500).json({ error: 'Could not update draft. Database migration may be pending.' });
  }
});

router.delete('/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  try {
    const result = await prisma.draft.deleteMany({ where: { id } });
    if (result.count === 0) return res.status(404).json({ error: 'Draft not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('Could not delete draft:', err);
    res.status(500).json({ error: 'Could not delete draft. Database migration may be pending.' });
  }
});

export default router;