import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { getDashboardStatsHandler } from '../controllers/dashboard.controller';

const router = Router();

/**
 * @openapi
 * /dashboard/stats:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get expense statistics
 *     description: USER sees own stats; ADMIN sees aggregate stats across all expenses.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard statistics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalExpenses: { type: integer, example: 42 }
 *                     totalAmount: { type: number, example: 125000.00 }
 *                     byStatus:
 *                       type: object
 *                       description: Count for each ExpenseStatus (all 8 always present)
 *                       example: { DRAFT: 5, SUBMITTED: 3, PROCESSING: 0, APPROVAL_REQUIRED: 8, APPROVED: 2, REJECTED: 4, COMPLETED: 20, FAILED: 0 }
 *                     byDepartment:
 *                       type: object
 *                       description: Count per department
 *                     pendingApprovals: { type: integer, example: 8 }
 *                     recentActivity:
 *                       type: array
 *                       description: Last 5 expenses by updated_at
 *                       items:
 *                         type: object
 *                         properties:
 *                           id: { type: integer }
 *                           title: { type: string }
 *                           amount: { type: number }
 *                           status: { type: string }
 *                           updated_at: { type: string, format: date-time }
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/stats', authenticate, getDashboardStatsHandler);

export default router;
