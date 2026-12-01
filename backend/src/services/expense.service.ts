import { ExpenseStatus } from '@prisma/client';
import type { ExpensePriority, UserRole, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { NotFoundError, ForbiddenError, ConflictError, InternalServerError } from '../errors/app-error';
import { buildPaginationMeta, calculateOffset } from '../utils/pagination';
import type { PaginationMeta } from '../utils/pagination';
import type { CreateExpenseInput, UpdateExpenseInput, ExpenseListQuery } from '../schemas/expense.schema';
import { env } from '../config/env';
import {
  assertTransition,
  buildAutoApprovalHistory,
  buildManualApprovalHistory,
  buildApproveHistory,
  buildRejectHistory,
} from './workflow.service';
import { expenseEventEmitter, EXPENSE_UPDATED_EVENT } from '../utils/event-emitter';
import type { ExpenseEvent } from '../utils/event-emitter';
import { toExpenseDTO, toHistoryEntryDTO } from '../utils/dto';
import type { ExpenseDTO, HistoryEntryDTO } from '../utils/dto';

// ─── Types ───────────────────────────────────────────────────────────────────

export type SerializedExpense = ExpenseDTO;

export interface ExpenseListResult {
  expenses: ExpenseDTO[];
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

function serializeExpense(expense: RawExpenseRecord): ExpenseDTO {
  return toExpenseDTO({
    ...expense,
    amount: expense.amount.toNumber(),
  });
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
): Promise<ExpenseDTO> {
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
  const { page, pageSize, search, status, department, category, priority, sortBy, sortOrder, startDate, endDate } =
    query;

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

  if (category) {
    where.category = category;
  }

  if (priority) {
    where.priority = priority;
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
): Promise<ExpenseDTO> {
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
): Promise<ExpenseDTO> {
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

  const updateData: Prisma.ExpenseUpdateManyMutationInput = { ...rest };

  if (expenseDate !== undefined) {
    updateData.expense_date = new Date(expenseDate);
  }

  // Re-check DRAFT in the WHERE clause so a concurrent submit can't slip in
  // between the status check above and this write.
  const updated = await prisma.$transaction(async (tx) => {
    // Nothing writable in the payload (e.g. only stripped fields like status):
    // the DRAFT check above already passed, so just return the current record.
    if (Object.keys(updateData).length === 0) {
      return tx.expense.findUniqueOrThrow({ where: { id: expenseId }, select: EXPENSE_SELECT });
    }
    const { count } = await tx.expense.updateMany({
      where: { id: expenseId, status: ExpenseStatus.DRAFT },
      data: updateData,
    });
    if (count === 0) throw new ConflictError('Expense can only be edited in DRAFT status');
    return tx.expense.findUniqueOrThrow({ where: { id: expenseId }, select: EXPENSE_SELECT });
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

  const { count } = await prisma.expense.deleteMany({
    where: { id: expenseId, status: ExpenseStatus.DRAFT },
  });
  if (count === 0) throw new ConflictError('Expense can only be deleted in DRAFT status');

  return { message: 'Expense deleted' };
}

// ─── Workflow Helpers ─────────────────────────────────────────────────────────

/**
 * Atomically moves an expense from `expected` to `next` inside a transaction.
 * The status is re-checked in the UPDATE's WHERE clause, so two concurrent
 * requests cannot both pass the earlier read-time check and double-apply.
 */
async function transitionStatus(
  tx: Prisma.TransactionClient,
  expenseId: number,
  expected: ExpenseStatus,
  next: ExpenseStatus,
): Promise<RawExpenseRecord> {
  const { count } = await tx.expense.updateMany({
    where: { id: expenseId, status: expected },
    data: { status: next },
  });
  if (count === 0) {
    throw new ConflictError('Expense status changed by another request; please refresh and retry');
  }
  return (await tx.expense.findUniqueOrThrow({
    where: { id: expenseId },
    select: EXPENSE_SELECT,
  })) as RawExpenseRecord;
}

async function getSystemActorId(): Promise<number> {
  // The earliest-created admin is the system actor (AUTO-7); ordering keeps
  // this stable when more than one admin exists.
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, orderBy: { id: 'asc' } });
  if (!admin) throw new InternalServerError('No admin user found for system actor');
  return admin.id;
}

// ─── Workflow Service Functions ───────────────────────────────────────────────

/**
 * AUTO-1..8, WF-TRANS-1..3: Submit an expense.
 * - amount < AUTO_APPROVE_THRESHOLD: DRAFT -> SUBMITTED -> PROCESSING -> APPROVED -> COMPLETED (4 history entries)
 * - amount >= AUTO_APPROVE_THRESHOLD: DRAFT -> SUBMITTED -> PROCESSING -> APPROVAL_REQUIRED (3 history entries)
 * All status updates and history inserts happen in a single $transaction.
 */
export async function submitExpense(
  expenseId: number,
  userId: number,
  role: UserRole,
): Promise<SerializedExpense> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { id: true, employee_id: true, status: true, amount: true },
  });

  if (!expense) throw new NotFoundError('Expense');

  // H-5: ADMIN can submit any expense; USER can only submit their own (AUTHZ-3)
  if (role !== 'ADMIN' && expense.employee_id !== userId) {
    throw new ForbiddenError('You can only access your own expenses');
  }

  // Validate transition from DRAFT -> SUBMITTED (throws 409 if not DRAFT)
  assertTransition(expense.status, ExpenseStatus.SUBMITTED);

  const systemActorId = await getSystemActorId();

  const threshold = env.AUTO_APPROVE_THRESHOLD;
  const isAutoApprove = (expense.amount as unknown as { toNumber: () => number }).toNumber() < threshold;

  const finalStatus = isAutoApprove ? ExpenseStatus.COMPLETED : ExpenseStatus.APPROVAL_REQUIRED;
  const historyEntries = isAutoApprove
    ? buildAutoApprovalHistory(userId, systemActorId)
    : buildManualApprovalHistory(userId, systemActorId);

  const updated = await prisma.$transaction(async (tx) => {
    const exp = await transitionStatus(tx, expenseId, ExpenseStatus.DRAFT, finalStatus);
    await tx.expenseHistory.createMany({
      data: historyEntries.map((h) => ({ expense_id: expenseId, ...h, comments: h.comments ?? null })),
    });
    return exp;
  });

  expenseEventEmitter.emit(EXPENSE_UPDATED_EVENT, {
    expenseId: updated.id,
    fromStatus: ExpenseStatus.DRAFT,
    toStatus: finalStatus,
    employeeId: expense.employee_id,
    performedBy: userId,
    timestamp: new Date().toISOString(),
  } satisfies ExpenseEvent);

  return serializeExpense(updated);
}

/**
 * APPR-1..7: Admin approves an APPROVAL_REQUIRED expense.
 * APPROVAL_REQUIRED -> APPROVED -> COMPLETED in one $transaction.
 * Self-approval is blocked (APPR-3).
 */
export async function approveExpense(
  expenseId: number,
  adminId: number,
  comments?: string,
): Promise<SerializedExpense> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { id: true, status: true, employee_id: true },
  });

  if (!expense) throw new NotFoundError('Expense');

  // APPR-3: Self-approval prevention
  if (expense.employee_id === adminId) throw new ForbiddenError('Cannot approve your own expense');

  // APPR-2: Must be APPROVAL_REQUIRED -> APPROVED transition
  assertTransition(expense.status, ExpenseStatus.APPROVED);

  const systemActorId = await getSystemActorId();
  const historyEntries = buildApproveHistory(adminId, systemActorId, comments);

  const updated = await prisma.$transaction(async (tx) => {
    const exp = await transitionStatus(
      tx,
      expenseId,
      ExpenseStatus.APPROVAL_REQUIRED,
      ExpenseStatus.COMPLETED,
    );
    await tx.expenseHistory.createMany({
      data: historyEntries.map((h) => ({ expense_id: expenseId, ...h, comments: h.comments ?? null })),
    });
    return exp;
  });

  expenseEventEmitter.emit(EXPENSE_UPDATED_EVENT, {
    expenseId: updated.id,
    fromStatus: ExpenseStatus.APPROVAL_REQUIRED,
    toStatus: ExpenseStatus.COMPLETED,
    employeeId: expense.employee_id,
    performedBy: adminId,
    timestamp: new Date().toISOString(),
  } satisfies ExpenseEvent);

  return serializeExpense(updated);
}

/**
 * REJ-1..9: Admin rejects an APPROVAL_REQUIRED expense with a mandatory comment.
 * APPROVAL_REQUIRED -> REJECTED (terminal).
 * Self-rejection is blocked (REJ-4).
 */
export async function rejectExpense(
  expenseId: number,
  adminId: number,
  comments: string,
): Promise<SerializedExpense> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { id: true, status: true, employee_id: true },
  });

  if (!expense) throw new NotFoundError('Expense');

  // REJ-4: Self-rejection prevention
  if (expense.employee_id === adminId) throw new ForbiddenError('Cannot reject your own expense');

  // REJ-2: Must be APPROVAL_REQUIRED -> REJECTED transition
  assertTransition(expense.status, ExpenseStatus.REJECTED);

  const historyEntries = buildRejectHistory(adminId, comments);

  const updated = await prisma.$transaction(async (tx) => {
    const exp = await transitionStatus(
      tx,
      expenseId,
      ExpenseStatus.APPROVAL_REQUIRED,
      ExpenseStatus.REJECTED,
    );
    await tx.expenseHistory.createMany({
      data: historyEntries.map((h) => ({ expense_id: expenseId, ...h, comments: h.comments ?? null })),
    });
    return exp;
  });

  expenseEventEmitter.emit(EXPENSE_UPDATED_EVENT, {
    expenseId: updated.id,
    fromStatus: ExpenseStatus.APPROVAL_REQUIRED,
    toStatus: ExpenseStatus.REJECTED,
    employeeId: expense.employee_id,
    performedBy: adminId,
    timestamp: new Date().toISOString(),
  } satisfies ExpenseEvent);

  return serializeExpense(updated);
}

// ─── Audit History ────────────────────────────────────────────────────────────

/**
 * HIST-1..8: Retrieve audit history for an expense.
 * - Throws NotFoundError if expense does not exist.
 * - Throws ForbiddenError if USER is not the owner.
 * - Returns history entries ordered by created_at ASC, with performer info (no password_hash).
 * - Maps to camelCase HistoryEntryDTO per API_SPECIFICATION.md §7.1.
 */
export async function getExpenseHistory(
  expenseId: number,
  userId: number,
  role: UserRole,
): Promise<HistoryEntryDTO[]> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { id: true, employee_id: true },
  });

  // M-2: Use NotFoundError('Expense') — produces "Expense not found" (not double "not found")
  if (!expense) throw new NotFoundError('Expense');

  if (role !== 'ADMIN' && expense.employee_id !== userId) {
    throw new ForbiddenError('Access denied');
  }

  const entries = await prisma.expenseHistory.findMany({
    where: { expense_id: expenseId },
    orderBy: { created_at: 'asc' },
    select: {
      id: true,
      expense_id: true,
      from_status: true,
      to_status: true,
      action: true,       // M-1: include action field
      comments: true,
      performed_by: true, // M-1: include performed_by scalar
      created_at: true,
      performer: {
        select: { id: true, name: true, email: true, role: true },
      },
    },
  });

  return entries.map(toHistoryEntryDTO);
}
