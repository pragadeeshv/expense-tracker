import type { ExpenseStatus, ExpensePriority, UserRole, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { NotFoundError, ForbiddenError, ConflictError } from '../errors/app-error';
import { buildPaginationMeta, calculateOffset } from '../utils/pagination';
import type { PaginationMeta } from '../utils/pagination';
import type { CreateExpenseInput, UpdateExpenseInput, ExpenseListQuery } from '../schemas/expense.schema';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ExpenseRecord {
  id: number;
  title: string;
  employee_id: number;
  department: string;
  category: string;
  amount: number;
  expense_date: Date;
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  created_by: number;
  created_at: Date;
  updated_at: Date;
  employee: {
    id: number;
    name: string;
    email: string;
  };
}

export interface ExpenseListResult {
  expenses: ExpenseRecord[];
  meta: PaginationMeta;
}

// Raw type as returned by Prisma (amount is Decimal)
interface RawExpenseRecord {
  id: number;
  title: string;
  employee_id: number;
  department: string;
  category: string;
  amount: { toNumber: () => number };
  expense_date: Date;
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  created_by: number;
  created_at: Date;
  updated_at: Date;
  employee: {
    id: number;
    name: string;
    email: string;
  };
}

// ─── Select Constant ─────────────────────────────────────────────────────────

const EXPENSE_SELECT = {
  id: true,
  title: true,
  employee_id: true,
  department: true,
  category: true,
  amount: true,
  expense_date: true,
  description: true,
  priority: true,
  status: true,
  created_by: true,
  created_at: true,
  updated_at: true,
  employee: {
    select: { id: true, name: true, email: true },
  },
} as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function serializeExpense(expense: RawExpenseRecord): ExpenseRecord {
  return {
    ...expense,
    amount: expense.amount.toNumber(),
  };
}

function assertOwnership(
  expense: { employee_id: number },
  userId: number,
  role: UserRole,
): void {
  if (role !== 'ADMIN' && expense.employee_id !== userId) {
    throw new ForbiddenError('You can only access your own expenses');
  }
}

function assertDraftStatus(expense: { status: ExpenseStatus }, action: string): void {
  if (expense.status !== 'DRAFT') {
    throw new ConflictError(`Expense can only be ${action} in DRAFT status`);
  }
}

// ─── Service Functions ────────────────────────────────────────────────────────

/**
 * EXP-CREATE-1..5: Create a new expense atomically with its CREATED history entry.
 * Status is always forced to DRAFT; employee_id and created_by are taken from userId.
 */
export async function createExpense(
  userId: number,
  data: CreateExpenseInput,
): Promise<ExpenseRecord> {
  const { expenseDate, ...rest } = data;

  const result = await prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        ...rest,
        expense_date: new Date(expenseDate),
        status: 'DRAFT',
        employee_id: userId,
        created_by: userId,
      },
      select: EXPENSE_SELECT,
    });

    await tx.expenseHistory.create({
      data: {
        expense_id: expense.id,
        from_status: null,
        to_status: 'DRAFT',
        action: 'CREATED',
        performed_by: userId,
      },
    });

    return expense;
  });

  return serializeExpense(result as RawExpenseRecord);
}

/**
 * CRUD-R-1..8: List expenses with filtering, search, sorting, and pagination.
 * USER sees only their own expenses; ADMIN sees all.
 */
export async function listExpenses(
  userId: number,
  role: UserRole,
  query: ExpenseListQuery,
): Promise<ExpenseListResult> {
  const { page, pageSize, search, status, department, sortBy, sortOrder, startDate, endDate } = query;

  const where: Prisma.ExpenseWhereInput = {};

  // CRUD-R-1: USER sees only own expenses
  if (role === 'USER') {
    where.employee_id = userId;
  }

  // CRUD-R-3: Search in title and description (case-insensitive)
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  // CRUD-R-4: Status filter
  if (status) {
    where.status = status;
  }

  // CRUD-R-5: Department filter
  if (department) {
    where.department = department;
  }

  // Date range filter on expense_date
  if (startDate ?? endDate) {
    where.expense_date = {};
    if (startDate) {
      where.expense_date.gte = new Date(startDate);
    }
    if (endDate) {
      where.expense_date.lte = new Date(endDate);
    }
  }

  // CRUD-R-6: Sort
  const orderBy: Prisma.ExpenseOrderByWithRelationInput = {
    [sortBy]: sortOrder,
  };

  const skip = calculateOffset(page, pageSize);

  const [rawExpenses, totalCount] = await Promise.all([
    prisma.expense.findMany({
      where,
      select: EXPENSE_SELECT,
      orderBy,
      skip,
      take: pageSize,
    }),
    prisma.expense.count({ where }),
  ]);

  const expenses = (rawExpenses as RawExpenseRecord[]).map(serializeExpense);

  return {
    expenses,
    meta: buildPaginationMeta(page, pageSize, totalCount),
  };
}

/**
 * CRUD-R-9..11: Get a single expense by ID with ownership check.
 */
export async function getExpenseById(
  expenseId: number,
  userId: number,
  role: UserRole,
): Promise<ExpenseRecord> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: EXPENSE_SELECT,
  });

  if (!expense) {
    throw new NotFoundError('Expense');
  }

  assertOwnership(expense, userId, role);

  return serializeExpense(expense as RawExpenseRecord);
}

/**
 * EXP-EDIT-1..5: Update a DRAFT expense. Only owner (or ADMIN) can edit.
 * Strips status, employee_id, created_by from payload.
 */
export async function updateExpense(
  expenseId: number,
  userId: number,
  role: UserRole,
  data: UpdateExpenseInput,
): Promise<ExpenseRecord> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { id: true, employee_id: true, status: true },
  });

  if (!expense) {
    throw new NotFoundError('Expense');
  }

  assertOwnership(expense, userId, role);
  assertDraftStatus(expense, 'edited');

  // EXP-EDIT-4: Strip protected fields (TypeScript strips them via type, but explicit for safety)
  const { expenseDate, ...rest } = data;

  const updateData: Prisma.ExpenseUpdateInput = { ...rest };

  if (expenseDate !== undefined) {
    updateData.expense_date = new Date(expenseDate);
  }

  const updated = await prisma.expense.update({
    where: { id: expenseId },
    data: updateData,
    select: EXPENSE_SELECT,
  });

  return serializeExpense(updated as RawExpenseRecord);
}

/**
 * EXP-DEL-1..4: Delete a DRAFT expense. Only owner (or ADMIN) can delete.
 * History is cascade-deleted by FK ON DELETE CASCADE.
 */
export async function removeExpense(
  expenseId: number,
  userId: number,
  role: UserRole,
): Promise<{ message: string }> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { id: true, employee_id: true, status: true },
  });

  if (!expense) {
    throw new NotFoundError('Expense');
  }

  assertOwnership(expense, userId, role);
  assertDraftStatus(expense, 'deleted');

  await prisma.expense.delete({ where: { id: expenseId } });

  return { message: 'Expense deleted' };
}
