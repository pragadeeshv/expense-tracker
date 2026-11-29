import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { getDashboardStatsHandler } from '../controllers/dashboard.controller';

const router = Router();

// GET /api/dashboard/stats — accessible to both USER and ADMIN
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/stats', authenticate, getDashboardStatsHandler);

export default router;
