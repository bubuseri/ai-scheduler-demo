import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'demo-secret-change-in-production';

export interface AuthRequest extends Request {
  user?: { userId: string };
}

/**
 * Simple JWT middleware for demo purposes.
 * In production, replace with proper authentication (OAuth, session-based, etc.)
 */
export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authorization header required' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * POST /api/auth/login — PIN-based login stub for demo
 * Returns a short-lived JWT on success.
 */
export function loginHandler(req: Request, res: Response): void {
  const { pin } = req.body as { pin?: string };
  // Demo: accept PIN 1234 for any user
  if (pin !== '1234') {
    res.status(401).json({ error: 'Invalid PIN' });
    return;
  }
  const token = jwt.sign({ userId: 'demo-user' }, JWT_SECRET, { expiresIn: '8h' });
  res.json({ token });
}
