import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { prisma } from './db.js';
import ordersRouter from './routes/orders.js';
import invoicesRouter from './routes/invoices.js';
import authRouter from './routes/auth.js';
import { requireAdmin } from './middleware/auth.js';
import clientsRouter from './routes/client.js';
import { getBusiness } from './config/business.js';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import draftsRouter from './routes/drafts.js';


const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(__dirname, '../../client/dist');


const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});
app.use('/api/auth/login', loginLimiter);
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/orders', requireAdmin, ordersRouter);
app.use('/api/invoices', invoicesRouter);
app.use('/api/clients', requireAdmin, clientsRouter);
app.use('/api/drafts', requireAdmin, draftsRouter);
app.get('/api/business', requireAdmin, (req, res) => {
  const { name, tagline } = getBusiness();
  res.json({ name, tagline });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/health/db', async (req, res) => {
  try {
    const clients = await prisma.client.count();
    const drafts = await prisma.draft.count();
    res.json({ status: 'ok', clients, drafts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Database connection failed' });
  }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});