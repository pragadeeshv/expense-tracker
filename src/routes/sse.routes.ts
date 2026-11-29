import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { streamExpenseUpdatesHandler } from '../controllers/sse.controller';

const router = Router();

// GET /api/events/stream — accessible to both USER and ADMIN
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/stream', authenticate, streamExpenseUpdatesHandler);

export default router;
