import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const router = Router();

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  const emailOk = email === process.env.ADMIN_EMAIL;
  const passwordOk = await bcrypt.compare(
    String(password || ''),
    process.env.ADMIN_PASSWORD_HASH
  );

  if (!emailOk || !passwordOk) {
    return res.status(401).json({ error: 'Incorrect email or password' });
  }

  const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token });
});

export default router;