import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../store/db.ts';
import { setAuthCookie, signAuthToken } from '../middlewares/auth.ts';

const authRouter = express.Router();

authRouter.post('/register', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!name || !email || password.length < 6) {
      res.status(400).json({ message: 'Name, valid email, and password (6+ characters) are required.' });
      return;
    }

    const existing = db.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ message: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = db.createUser({
      name,
      email,
      passwordHash,
      provider: 'local',
      credits: 100,
      plan: 'free',
    });

    db.createTransaction({
      userId: user._id,
      planId: 'welcome',
      planName: 'Welcome Starter Credits',
      creditsAdded: 100,
      amountLabel: 'Free',
      status: 'completed',
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    res.status(201).json({ user: db.toSafeUser(user), token });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Registration failed.' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required.' });
      return;
    }

    if (email === 'alex.mercer@interviewiq.demo') {
      await db.ensureDemoAccount();
    }

    const user = db.findUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({
        message:
          'No account found for this email. Switch to Create Account to register, or click Try Demo Candidate Account.',
      });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ message: 'Incorrect password. Please try again.' });
      return;
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    res.status(200).json({ user: db.toSafeUser(user), token });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Sign in failed.' });
  }
});

authRouter.post('/google', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();

    if (!email || !name) {
      res.status(400).json({ message: 'Name and email are required.' });
      return;
    }

    let user = db.findUserByEmail(email);
    if (!user) {
      user = db.createUser({
        name,
        email,
        provider: 'google',
        credits: 100,
        plan: 'free',
      });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    res.status(200).json({ user: db.toSafeUser(user), token });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Google auth failed.' });
  }
});

authRouter.post('/demo', async (_req, res) => {
  try {
    const user = await db.ensureDemoAccount();
    const token = signAuthToken(user);
    setAuthCookie(res, token);
    res.status(200).json({ user: db.toSafeUser(user), token });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Demo login failed.' });
  }
});

authRouter.get('/logout', (_req, res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie('token', {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
  });
  res.status(200).json({ message: 'Logged out successfully.' });
});

export default authRouter;
