import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../store/db.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'interviewiq_dev_fallback_secret_change_in_prod';

export interface AuthTokenPayload {
  userId: string;
  name?: string;
  email?: string;
  provider?: 'local' | 'google' | 'demo';
}

export function signAuthToken(user: {
  _id: string;
  name: string;
  email: string;
  provider: 'local' | 'google' | 'demo';
}): string {
  const payload: AuthTokenPayload = {
    userId: user._id,
    name: user.name,
    email: user.email,
    provider: user.provider,
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function setAuthCookie(res: Response, token: string): void {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('token', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.token as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

    const token = bearerToken || cookieToken;
    if (!token) {
      res.status(401).json({ message: 'Authentication required. Please sign in.' });
      return;
    }

    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    if (!decoded?.userId) {
      res.status(401).json({ message: 'Invalid authentication token.' });
      return;
    }

    await db.ensureUserFromClaims(decoded);
    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
}
