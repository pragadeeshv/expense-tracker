import { Router } from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import authRouter from './auth.routes';
import userRouter from './user.routes';
import expenseRouter from './expense.routes';
import dashboardRouter from './dashboard.routes';
import sseRouter from './sse.routes';

/**
 * Root API router — mounted at /api in app.ts.
 *
 * Routes added per phase:
 *   Phase 1: GET /health
 *   Phase 2: DB connectivity check added to /health
 *   Phase 3: auth routes
 *   Phase 4: user routes
 *   Phase 5: expense CRUD routes
 *   Phase 6: workflow routes
 *   Phase 7: history routes
 *   Phase 8: dashboard routes
 *   Phase 9: SSE event routes
 */
const router = Router();

// ─── Health Check ───────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        db: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connection failed',
      },
    });
  }
});

// ─── Auth Routes ─────────────────────────────────────────────────────────────
router.use('/auth', authRouter);

// ─── User Routes ─────────────────────────────────────────────────────────────
router.use('/users', userRouter);

// ─── Expense Routes ───────────────────────────────────────────────────────────
router.use('/expenses', expenseRouter);

// ─── Dashboard Routes ─────────────────────────────────────────────────────────
router.use('/dashboard', dashboardRouter);

// ─── SSE Event Routes ─────────────────────────────────────────────────────────
router.use('/events', sseRouter);

export default router;
