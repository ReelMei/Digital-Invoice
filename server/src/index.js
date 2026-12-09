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


const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/orders', requireAdmin, ordersRouter);
app.use('/api/invoices', invoicesRouter);
app.use('/api/clients', requireAdmin, clientsRouter);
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
    res.json({ status: 'ok', clients });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Database connection failed' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});