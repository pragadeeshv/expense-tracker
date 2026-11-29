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

// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/', authenticate, validate({ body: createExpenseSchema }), createExpense);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/', authenticate, validate({ query: expenseListQuerySchema }), listExpenses);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/:id', authenticate, validate({ params: expenseIdParamSchema }), getExpenseById);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.patch('/:id', authenticate, validate({ params: expenseIdParamSchema, body: updateExpenseSchema }), updateExpense);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.delete('/:id', authenticate, validate({ params: expenseIdParamSchema }), removeExpense);

// Audit history route
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/:id/history', authenticate, validate({ params: expenseIdParamSchema }), getExpenseHistoryHandler);

// Workflow routes
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/:id/submit', authenticate, validate({ params: expenseIdParamSchema }), submitExpenseHandler);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/:id/approve', authenticate, authorize(UserRole.ADMIN), validate({ params: expenseIdParamSchema, body: approveExpenseSchema }), approveExpenseHandler);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/:id/reject', authenticate, authorize(UserRole.ADMIN), validate({ params: expenseIdParamSchema, body: rejectExpenseSchema }), rejectExpenseHandler);

export default router;
