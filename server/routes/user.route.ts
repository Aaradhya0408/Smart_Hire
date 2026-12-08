import express from 'express';
import { db } from '../store/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middlewares/auth.ts';

const userRouter = express.Router();

userRouter.get('/current-user', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.userId ? db.findUserById(req.userId) : undefined;
  if (!user) {
    res.status(404).json({ message: 'User not found.' });
    return;
  }
  res.status(200).json(db.toSafeUser(user));
});

export default userRouter;
