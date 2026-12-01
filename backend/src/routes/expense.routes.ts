import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  createExpenseSchema,
  updateExpenseSchema,
  expenseListQuerySchema,
  expenseIdParamSchema,
  approveExpenseSchema,
  rejectExpenseSchema,
} from '../schemas/expense.schema';
import {
  createExpense,
  listExpenses,
  getExpenseById,
  updateExpense,
  removeExpense,
  submitExpenseHandler,
  approveExpenseHandler,
  rejectExpenseHandler,
  getExpenseHistoryHandler,
} from '../controllers/expense.controller';

const router = Router();

/**
 * @openapi
 * /expenses:
 *   post:
 *     tags: [Expenses]
 *     summary: Create a new expense (DRAFT status)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, department, category, amount, expenseDate, priority]
 *             properties:
 *               title: { type: string, maxLength: 255, example: Client Meeting Travel }
 *               department: { type: string, maxLength: 100, example: Sales }
 *               category: { type: string, maxLength: 100, example: Travel }
 *               amount: { type: number, minimum: 0.01, example: 12500 }
 *               expenseDate: { type: string, format: date, example: '2026-11-10' }
 *               description: { type: string }
 *               priority: { type: string, enum: [LOW, MEDIUM, HIGH] }
 *     responses:
 *       201:
 *         description: Expense created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/ExpenseObject' }
 *       400:
 *         description: Validation failed
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *   get:
 *     tags: [Expenses]
 *     summary: List expenses (USER sees own; ADMIN sees all)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: pageSize
 *         schema: { type: integer, default: 10, maximum: 100 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Search in title and description
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [DRAFT, SUBMITTED, PROCESSING, APPROVAL_REQUIRED, APPROVED, REJECTED, COMPLETED, FAILED] }
 *       - in: query
 *         name: department
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: priority
 *         schema: { type: string, enum: [LOW, MEDIUM, HIGH] }
 *       - in: query
 *         name: startDate
 *         description: Expense date on or after (YYYY-MM-DD)
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: endDate
 *         description: Expense date on or before (YYYY-MM-DD)
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: sortBy
 *         schema: { type: string, enum: [id, created_at, expense_date, amount, title, status], default: created_at }
 *       - in: query
 *         name: sortOrder
 *         schema: { type: string, enum: [asc, desc], default: desc }
 *     responses:
 *       200:
 *         description: Paginated expense list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/ExpenseObject' }
 *                 meta: { $ref: '#/components/schemas/PaginationMeta' }
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/', authenticate, validate({ body: createExpenseSchema }), createExpense);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/', authenticate, validate({ query: expenseListQuerySchema }), listExpenses);

/**
 * @openapi
 * /expenses/{id}:
 *   get:
 *     tags: [Expenses]
 *     summary: Get a single expense by ID
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Expense record
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/ExpenseObject' }
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       403:
 *         description: Forbidden — not expense owner
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: Expense not found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *   patch:
 *     tags: [Expenses]
 *     summary: Update a DRAFT expense
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               department: { type: string }
 *               category: { type: string }
 *               amount: { type: number }
 *               expenseDate: { type: string, format: date }
 *               description: { type: string }
 *               priority: { type: string, enum: [LOW, MEDIUM, HIGH] }
 *     responses:
 *       200:
 *         description: Updated expense
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/ExpenseObject' }
 *       409:
 *         description: Expense is not in DRAFT status
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *   delete:
 *     tags: [Expenses]
 *     summary: Delete a DRAFT expense
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Expense deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     message: { type: string, example: Expense deleted }
 *       409:
 *         description: Expense is not in DRAFT status
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/:id', authenticate, validate({ params: expenseIdParamSchema }), getExpenseById);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.patch('/:id', authenticate, validate({ params: expenseIdParamSchema, body: updateExpenseSchema }), updateExpense);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.delete('/:id', authenticate, validate({ params: expenseIdParamSchema }), removeExpense);

/**
 * @openapi
 * /expenses/{id}/history:
 *   get:
 *     tags: [History]
 *     summary: Get complete workflow audit history for an expense
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Chronological history entries
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/HistoryEntryObject' }
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       403:
 *         description: Forbidden — not expense owner
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: Expense not found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/:id/history', authenticate, validate({ params: expenseIdParamSchema }), getExpenseHistoryHandler);

/**
 * @openapi
 * /expenses/{id}/submit:
 *   post:
 *     tags: [Workflow]
 *     summary: Submit a DRAFT expense for processing
 *     description: |
 *       Triggers the workflow state machine.
 *       - **amount < ₹5,000**: auto-approval chain → final status `COMPLETED`
 *       - **amount ≥ ₹5,000**: stops at `APPROVAL_REQUIRED` for admin review
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Expense submitted (status is COMPLETED or APPROVAL_REQUIRED)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/ExpenseObject' }
 *       403:
 *         description: Forbidden — not expense owner
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: Expense not found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       409:
 *         description: Expense is not in DRAFT status
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/:id/submit', authenticate, validate({ params: expenseIdParamSchema }), submitExpenseHandler);

/**
 * @openapi
 * /expenses/{id}/approve:
 *   post:
 *     tags: [Workflow]
 *     summary: Approve an APPROVAL_REQUIRED expense (ADMIN only)
 *     description: Atomically transitions APPROVAL_REQUIRED → APPROVED → COMPLETED. Admin cannot approve their own expense.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               comments: { type: string, example: Approved for annual conference }
 *     responses:
 *       200:
 *         description: Expense approved and completed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/ExpenseObject' }
 *       403:
 *         description: Forbidden — ADMIN only or self-approval blocked
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: Expense not found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       409:
 *         description: Expense is not in APPROVAL_REQUIRED status
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/:id/approve', authenticate, authorize(UserRole.ADMIN), validate({ params: expenseIdParamSchema, body: approveExpenseSchema }), approveExpenseHandler);

/**
 * @openapi
 * /expenses/{id}/reject:
 *   post:
 *     tags: [Workflow]
 *     summary: Reject an APPROVAL_REQUIRED expense (ADMIN only)
 *     description: Transitions APPROVAL_REQUIRED → REJECTED (terminal). Rejection comment is mandatory. Admin cannot reject their own expense.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [comments]
 *             properties:
 *               comments: { type: string, minLength: 1, example: 'Missing receipts. Please attach all relevant documents.' }
 *     responses:
 *       200:
 *         description: Expense rejected
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/ExpenseObject' }
 *       400:
 *         description: Rejection comment is required
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       403:
 *         description: Forbidden — ADMIN only or self-rejection blocked
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       409:
 *         description: Expense is not in APPROVAL_REQUIRED status
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/:id/reject', authenticate, authorize(UserRole.ADMIN), validate({ params: expenseIdParamSchema, body: rejectExpenseSchema }), rejectExpenseHandler);

export default router;
