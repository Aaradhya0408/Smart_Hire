import express from 'express';
import { db } from '../store/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middlewares/auth.ts';
import type { PlanTier } from '../types.ts';

const paymentRouter = express.Router();

export const CREDIT_PLANS: Array<{
  id: PlanTier;
  name: string;
  audience: string;
  priceLabel: string;
  credits: number;
  sessionsLabel: string;
  features: string[];
}> = [
  {
    id: 'free',
    name: 'Free Starter',
    audience: 'For trying your first mock interviews',
    priceLabel: '$0',
    credits: 100,
    sessionsLabel: '2 full interviews included on signup',
    features: [
      '100 welcome credits (50 credits per interview)',
      'PDF resume parsing & tailored questions',
      'Voice + text interview mode with AI avatar',
      'Downloadable PDF performance report',
    ],
  },
  {
    id: 'starter',
    name: 'Practice Pack',
    audience: 'For upcoming single-company loops',
    priceLabel: '$9',
    credits: 250,
    sessionsLabel: '5 full interviews (+250 credits)',
    features: [
      '250 instant interview credits',
      'Technical, HR, and Behavioral modes',
      'Per-question scoring & ideal answer guides',
      'Full session history & trend analytics',
    ],
  },
  {
    id: 'pro',
    name: 'Interview Pro',
    audience: 'For active multi-company job searches',
    priceLabel: '$19',
    credits: 600,
    sessionsLabel: '12 full interviews (+600 credits)',
    features: [
      '600 instant interview credits',
      'Deep resume project & skill probing',
      'Smart follow-up prompts after every answer',
      'Priority coaching summaries & PDF exports',
    ],
  },
];

paymentRouter.get('/plans', requireAuth, (req: AuthenticatedRequest, res) => {
  const transactions = req.userId ? db.findTransactionsByUserId(req.userId) : [];
  res.status(200).json({
    plans: CREDIT_PLANS,
    transactions,
  });
});

paymentRouter.post('/claim-bonus', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.userId ? db.findUserById(req.userId) : undefined;
  if (!user) {
    res.status(404).json({ message: 'User not found.' });
    return;
  }

  const bonusCredits = 50;
  const updated = db.updateUser(user._id, {
    credits: user.credits + bonusCredits,
    lastBonusClaimAt: new Date().toISOString(),
  });

  const transaction = db.createTransaction({
    userId: user._id,
    planId: 'daily-bonus',
    planName: 'Practice Credit Refill',
    creditsAdded: bonusCredits,
    amountLabel: 'Free',
    status: 'completed',
  });

  res.status(200).json({
    user: updated ? db.toSafeUser(updated) : db.toSafeUser(user),
    transaction,
    message: '50 practice credits added to your account.',
  });
});

paymentRouter.post('/purchase', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.userId ? db.findUserById(req.userId) : undefined;
  if (!user) {
    res.status(404).json({ message: 'User not found.' });
    return;
  }

  const planId = String(req.body?.planId ?? '') as PlanTier;
  const plan = CREDIT_PLANS.find((p) => p.id === planId && p.id !== 'free');
  if (!plan) {
    res.status(400).json({ message: 'Invalid credit pack selected.' });
    return;
  }

  const updated = db.updateUser(user._id, {
    credits: user.credits + plan.credits,
    plan: plan.id,
  });

  const transaction = db.createTransaction({
    userId: user._id,
    planId: plan.id,
    planName: plan.name,
    creditsAdded: plan.credits,
    amountLabel: plan.priceLabel,
    status: 'completed',
  });

  res.status(200).json({
    user: updated ? db.toSafeUser(updated) : db.toSafeUser(user),
    transaction,
    message: `${plan.credits} credits added from ${plan.name}.`,
  });
});

export default paymentRouter;
