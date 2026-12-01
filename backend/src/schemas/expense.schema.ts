import { z } from 'zod';

const expenseDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expense date must be a valid date in YYYY-MM-DD format')
  .refine((d) => !isNaN(new Date(d).getTime()), 'Expense date must be a valid date');

export const createExpenseSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title must not exceed 255 characters'),
  department: z.string().min(1, 'Department is required').max(100),
  category: z.string().min(1, 'Category is required').max(100),
  amount: z.number().positive('Amount must be greater than zero'),
  expenseDate: expenseDateSchema,
  description: z.string().optional().default(''),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH'], { errorMap: () => ({ message: 'Invalid priority value' }) }),
});

export const updateExpenseSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  department: z.string().min(1).max(100).optional(),
  category: z.string().min(1).max(100).optional(),
  amount: z.number().positive('Amount must be greater than zero').optional(),
  expenseDate: expenseDateSchema.optional(),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
});

export const expenseListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  status: z
    .enum(['DRAFT', 'SUBMITTED', 'PROCESSING', 'APPROVAL_REQUIRED', 'APPROVED', 'REJECTED', 'COMPLETED', 'FAILED'])
    .optional(),
  department: z.string().optional(),
  category: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  sortBy: z.enum(['id', 'created_at', 'expense_date', 'amount', 'title', 'status']).default('created_at'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  startDate: expenseDateSchema.optional(),
  endDate: expenseDateSchema.optional(),
});

export const expenseIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const rejectExpenseSchema = z.object({
  comments: z.string().min(1, 'Rejection comment is required'),
});

export const approveExpenseSchema = z.object({
  comments: z.string().optional(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;
export type ApproveExpenseInput = z.infer<typeof approveExpenseSchema>;
export type RejectExpenseInput = z.infer<typeof rejectExpenseSchema>;
