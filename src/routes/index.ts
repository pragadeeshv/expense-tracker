import { Router } from 'express';
import type { Request, Response } from 'express';

/**
 * Root API router — mounted at /api in app.ts.
 *
 * Routes added per phase:
 *   Phase 1: GET /health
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
router.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
