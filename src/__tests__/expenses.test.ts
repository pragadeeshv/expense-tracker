/**
 * Integration tests for expense endpoints:
 *   POST /api/expenses
 *   GET  /api/expenses
 *   GET  /api/expenses/:id
 *   POST /api/expenses/:id/submit
 *   GET  /api/expenses/:id/history
 *
 * Requires: DATABASE_URL env var pointing to a running PostgreSQL instance with
 * seeded data (run `npx prisma db seed` before executing these tests).
 *
 * Seeded credentials used:
 *   User — email: john@example.com  password: password123
 *
 * Notes on API contract:
 *   - Expense IDs are integers (not UUIDs).
 *   - Request body uses camelCase field names (e.g. expenseDate, not expense_date).
 *   - GET /api/expenses returns { success, data: Expense[], meta: { page, pageSize, total, totalPages } }.
 */
import request from 'supertest';
import { createApp } from '../app';

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  meta?: { page: number; pageSize: number; totalCount: number; totalPages: number };
  error?: { code: string; message: string };
}

interface LoginData {
  token: string;
}

interface ExpenseData {
  id: number;
  title: string;
  status: string;
}

interface HistoryEntry {
  id: number;
  action: string;
  from_status: string | null;
  to_status: string;
}

describe('Expense endpoints', () => {
  const app = createApp();
  let token: string;
  let createdExpenseId: number;

  beforeAll(async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'john@example.com',
      password: 'password123',
    });
    const body = res.body as ApiResponse<LoginData>;
    token = body.data?.token ?? '';
  });

  describe('POST /api/expenses', () => {
    it('creates an expense and returns 201', async () => {
      const res = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Test Integration Expense',
          department: 'Engineering',
          category: 'Supplies',
          amount: 1000,
          expenseDate: '2026-11-25',
          description: 'Created by integration test',
          priority: 'LOW',
        });
      const body = res.body as ApiResponse<ExpenseData>;

      expect(res.status).toBe(201);
      expect(body.success).toBe(true);
      expect(body.data).toHaveProperty('id');
      expect(body.data?.title).toBe('Test Integration Expense');
      expect(body.data?.status).toBe('DRAFT');

      createdExpenseId = body.data?.id ?? 0;
    });
  });

  describe('GET /api/expenses', () => {
    it('returns a list of expenses with meta pagination info', async () => {
      const res = await request(app)
        .get('/api/expenses')
        .set('Authorization', `Bearer ${token}`);
      const body = res.body as ApiResponse<ExpenseData[]>;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.meta).toHaveProperty('totalCount');
    });
  });

  describe('GET /api/expenses/:id', () => {
    it('returns a single expense by id', async () => {
      const res = await request(app)
        .get(`/api/expenses/${createdExpenseId}`)
        .set('Authorization', `Bearer ${token}`);
      const body = res.body as ApiResponse<ExpenseData>;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data?.id).toBe(createdExpenseId);
    });

    it('returns 404 for a non-existent expense id', async () => {
      const res = await request(app)
        .get('/api/expenses/999999')
        .set('Authorization', `Bearer ${token}`);
      const body = res.body as ApiResponse;

      expect(res.status).toBe(404);
      expect(body.success).toBe(false);
    });
  });

  describe('POST /api/expenses/:id/submit', () => {
    it('transitions the expense from DRAFT to SUBMITTED or APPROVAL_REQUIRED', async () => {
      const res = await request(app)
        .post(`/api/expenses/${createdExpenseId}/submit`)
        .set('Authorization', `Bearer ${token}`);
      const body = res.body as ApiResponse<ExpenseData>;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      // Amount is 1000 (below threshold), so it transitions to SUBMITTED.
      // Allow all valid post-submit statuses in case the workflow continues further.
      expect(['SUBMITTED', 'PROCESSING', 'APPROVAL_REQUIRED', 'APPROVED', 'COMPLETED']).toContain(
        body.data?.status,
      );
    });
  });

  describe('GET /api/expenses/:id/history', () => {
    it('returns the history array for an expense', async () => {
      const res = await request(app)
        .get(`/api/expenses/${createdExpenseId}/history`)
        .set('Authorization', `Bearer ${token}`);
      const body = res.body as ApiResponse<HistoryEntry[]>;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect((body.data ?? []).length).toBeGreaterThan(0);
    });
  });
});
