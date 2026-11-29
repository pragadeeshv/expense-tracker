import type { Request, Response, NextFunction } from 'express';
import { getDashboardStats } from '../services/dashboard.service';

export async function getDashboardStatsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;
    const stats = await getDashboardStats(userId, role);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
}
