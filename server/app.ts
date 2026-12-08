import express from 'express';
import cookieParser from 'cookie-parser';
import authRouter from './routes/auth.route.ts';
import userRouter from './routes/user.route.ts';
import interviewRouter from './routes/interview.route.ts';
import paymentRouter from './routes/payment.route.ts';

export function createApiApp() {
  const app = express();

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get(['/health', '/api/health'], (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/user', userRouter);
  app.use('/api/interview', interviewRouter);
  app.use('/api/payment', paymentRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ message: 'API endpoint not found.' });
  });

  return app;
}
