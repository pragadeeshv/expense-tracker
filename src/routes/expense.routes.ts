import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import {
  createExpenseSchema,
  updateExpenseSchema,
  expenseListQuerySchema,
  expenseIdParamSchema,
} from '../schemas/expense.schema';
import {
  createExpense,
  listExpenses,
  getExpenseById,
  updateExpense,
  removeExpense,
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

export default router;
