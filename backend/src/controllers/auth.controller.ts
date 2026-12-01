import type { Request, Response, NextFunction } from 'express';
import { login, getCurrentUser } from '../services/auth.service';

export async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const result = await login(email, password);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function meHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      // Should never happen if authenticate middleware ran correctly
      return next(new Error('User not attached to request'));
    }
    // Fetch fresh user data from DB (ensures latest status/role)
    const user = await getCurrentUser(req.user.id);
    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}
