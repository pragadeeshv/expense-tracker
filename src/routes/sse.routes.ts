import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { streamExpenseUpdatesHandler } from '../controllers/sse.controller';

const router = Router();

/**
 * @openapi
 * /events/stream:
 *   get:
 *     tags: [Events]
 *     summary: Subscribe to real-time expense status updates (SSE)
 *     description: |
 *       Server-Sent Events stream. Sends `expense_status_change` events on every workflow transition.
 *       Native browser `EventSource` cannot set headers — pass the JWT as a query parameter instead:
 *       `GET /api/events/stream?token=<jwt_token>`
 *
 *       **Events:**
 *       - `connected` — sent immediately on connection
 *       - `expense_status_change` — sent after each workflow transition
 *       - `: heartbeat` — sent every 30 seconds (comment line)
 *
 *       **Filtering:** USER receives only events for their own expenses; ADMIN receives all.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: token
 *         schema: { type: string }
 *         description: JWT token (alternative to Authorization header for EventSource)
 *     responses:
 *       200:
 *         description: SSE stream opened
 *         content:
 *           text/event-stream:
 *             schema:
 *               type: string
 *               example: "event: connected\ndata: {}\n\nevent: expense_status_change\ndata: {\"expenseId\":1,\"fromStatus\":\"DRAFT\",\"toStatus\":\"COMPLETED\",\"performedBy\":1,\"timestamp\":\"2026-11-30T10:00:00.000Z\"}\n\n"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/stream', authenticate, streamExpenseUpdatesHandler);

export default router;
