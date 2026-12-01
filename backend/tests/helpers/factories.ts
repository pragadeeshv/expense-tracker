/**
 * Test data factories.
 *
 * All helpers return plain data ready to send via Supertest or Prisma.
 * Seeded users (john, jane, admin, inactive) are NOT created here — they come
 * from `npx prisma db seed` and are preserved across test runs.
 */
import request from 'supertest';
import type { Application } from 'express';
import { ExpensePriority, ExpenseStatus } from '@prisma/client';
import { prisma } from './setup';

// ─── Seed user credentials (must match prisma/seed.ts) ──────────────────────

export const SEED_USERS = {
  john: { email: 'john@example.com', password: 'password123' },
  jane: { email: 'jane@example.com', password: 'password123' },
  admin: { email: 'admin@example.com', password: 'admin123' },
  inactive: { email: 'inactive@example.com', password: 'password123' },
} as const;

// ─── Token helpers ───────────────────────────────────────────────────────────

interface LoginBody {
  success: boolean;
  data?: { token: string; user: { id: number; role: string } };
}

export async function getAuthToken(app: Application, email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  const body = res.body as LoginBody;
  if (!body.data?.token) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(res.body)}`);
  }
  return body.data.token;
}

export async function getUserId(app: Application, email: string, password: string): Promise<number> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  const body = res.body as LoginBody;
  if (!body.data?.user.id) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(res.body)}`);
  }
  return body.data.user.id;
}

// ─── Expense factory ─────────────────────────────────────────────────────────

export interface ExpenseOverrides {
  title?: string;
  department?: string;
  category?: string;
  amount?: number;
  expenseDate?: string;
  description?: string;
  priority?: string;
}

export const DEFAULT_EXPENSE: Required<ExpenseOverrides> = {
  title: 'Factory Expense',
  department: 'Engineering',
  category: 'Supplies',
  amount: 1000,
  expenseDate: '2026-11-25',
  description: 'Created by test factory',
  priority: 'LOW',
};

/** POST /api/expenses and return the created expense id */
export async function createTestExpense(
  app: Application,
  token: string,
  overrides: ExpenseOverrides = {},
): Promise<number> {
  const payload = { ...DEFAULT_EXPENSE, ...overrides };
  const res = await request(app)
    .post('/api/expenses')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);

  if (res.status !== 201) {
    throw new Error(`createTestExpense failed: ${JSON.stringify(res.body)}`);
  }
  const body = res.body as { data: { id: number } };
  return body.data.id;
}

/** Create expense and immediately submit it; returns the expense id */
export async function createAndSubmitExpense(
  app: Application,
  token: string,
  overrides: ExpenseOverrides = {},
): Promise<{ id: number; status: string }> {
  const id = await createTestExpense(app, token, overrides);
  const res = await request(app)
    .post(`/api/expenses/${id}/submit`)
    .set('Authorization', `Bearer ${token}`);

  if (res.status !== 200) {
    throw new Error(`createAndSubmitExpense submit failed: ${JSON.stringify(res.body)}`);
  }
  const body = res.body as { data: { id: number; status: string } };
  return { id, status: body.data.status };
}

// ─── Direct DB factory (bypasses API; for seeding corner-case states) ────────

export async function seedExpenseWithStatus(
  employeeId: number,
  status: ExpenseStatus,
  amount = 5000,
): Promise<number> {
  const expense = await prisma.expense.create({
    data: {
      title: `Seeded ${status} expense`,
      employee_id: employeeId,
      department: 'Engineering',
      category: 'Test',
      amount,
      expense_date: new Date('2026-11-25'),
      description: `DB-seeded expense in ${status} state`,
      priority: ExpensePriority.LOW,
      status,
      created_by: employeeId,
    },
  });

  // Create the CREATED history entry every expense must have
  await prisma.expenseHistory.create({
    data: {
      expense_id: expense.id,
      from_status: null,
      to_status: ExpenseStatus.DRAFT,
      action: 'CREATED',
      comments: 'Expense created',
      performed_by: employeeId,
    },
  });

  return expense.id;
}
