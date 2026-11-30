/**
 * PRD Reviewer Test Script — E2E Acceptance
 * Test IDs: E2E-001 to E2E-023
 *
 * This test reproduces the exact reviewer script from the PRD as a single
 * sequential test suite. Each step depends on the previous step's outcome.
 * All steps run against a fresh set of test expenses (users are preserved from seed).
 *
 * Requires: seeded DB (npx prisma db seed)
 */
import request from 'supertest';
import { createApp } from '../../src/app';
import { truncateTables, disconnectPrisma } from '../helpers/setup';

const app = createApp();

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  meta?: { page: number; pageSize: number; totalCount: number; totalPages: number };
  error?: { code: string; message: string; details?: Array<{ field: string; message: string }> };
}

interface LoginData {
  token: string;
  user: { id: number; role: string };
}

interface ExpenseData {
  id: number;
  title: string;
  status: string;
  amount: number;
  employeeId: number;
}

interface HistoryEntry {
  action: string;
  fromStatus: string | null;
  toStatus: string;
  comments?: string;
}

// Shared state across all E2E steps
let userToken: string;
let adminToken: string;
let lowValueExpenseId: number;   // ₹2,500 — auto-approved
let highValueExpenseId: number;  // ₹5,000 — manually approved
let rejectedExpenseId: number;   // ₹8,750 — rejected

describe('PRD Reviewer Test Script (E2E)', () => {
  beforeAll(async () => {
    await truncateTables();
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('E2E-001: Login as User — john@example.com', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'john@example.com', password: 'password123' });
    const body = res.body as ApiResponse<LoginData>;

    expect(res.status).toBe(200);
    expect(body.data?.token).toBeDefined();
    expect(body.data?.user.role).toBe('USER');

    userToken = body.data!.token;
  });

  it('E2E-002: Create expense below ₹5,000 (amount: 2500, title: "Office Supplies")', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Office Supplies',
        department: 'Engineering',
        category: 'Supplies',
        amount: 2500,
        expenseDate: '2026-11-25',
        description: 'E2E test expense below threshold',
        priority: 'LOW',
      });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(201);
    expect(body.data?.status).toBe('DRAFT');
    expect(body.data?.id).toBeDefined();

    lowValueExpenseId = body.data!.id;
  });

  it('E2E-003: Expense appears in list', async () => {
    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    const found = (body.data ?? []).some((e) => e.id === lowValueExpenseId && e.title === 'Office Supplies');
    expect(found).toBe(true);
  });

  it('E2E-004: Submit low-value expense — auto-approves to COMPLETED', async () => {
    const res = await request(app)
      .post(`/api/expenses/${lowValueExpenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('COMPLETED');
  });

  it('E2E-005: Re-fetch low-value expense persists COMPLETED status', async () => {
    const res = await request(app)
      .get(`/api/expenses/${lowValueExpenseId}`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('COMPLETED');
  });

  it('E2E-006: Create expense at ₹5,000 (title: "Client Dinner")', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Client Dinner',
        department: 'Sales',
        category: 'Food',
        amount: 5000,
        expenseDate: '2026-11-26',
        description: 'E2E test expense at threshold',
        priority: 'MEDIUM',
      });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(201);
    expect(body.data?.status).toBe('DRAFT');

    highValueExpenseId = body.data!.id;
  });

  it('E2E-007: Submit ₹5,000 expense — goes to APPROVAL_REQUIRED', async () => {
    const res = await request(app)
      .post(`/api/expenses/${highValueExpenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('APPROVAL_REQUIRED');
  });

  it('E2E-008: Login as Admin', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin123' });
    const body = res.body as ApiResponse<LoginData>;

    expect(res.status).toBe(200);
    expect(body.data?.user.role).toBe('ADMIN');

    adminToken = body.data!.token;
  });

  it('E2E-009: Admin approves pending expense → COMPLETED', async () => {
    const res = await request(app)
      .post(`/api/expenses/${highValueExpenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('COMPLETED');
  });

  it('E2E-010: Approved expense history shows full chain', async () => {
    const res = await request(app)
      .get(`/api/expenses/${highValueExpenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];
    const actions = history.map((h) => h.action);

    expect(res.status).toBe(200);
    expect(actions).toContain('CREATED');
    expect(actions).toContain('SUBMITTED');
    expect(actions).toContain('PROCESSING');
    expect(actions).toContain('APPROVAL_REQUESTED');
    expect(actions).toContain('APPROVED');
    expect(actions).toContain('COMPLETED');
  });

  it('E2E-011: Create expense ≥ ₹5,000 as User (amount: 8750, title: "Team Dinner")', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Team Dinner',
        department: 'Sales',
        category: 'Food',
        amount: 8750,
        expenseDate: '2026-11-27',
        description: 'E2E test for rejection',
        priority: 'HIGH',
      });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(201);
    expect(body.data?.status).toBe('DRAFT');

    rejectedExpenseId = body.data!.id;
  });

  it('E2E-012: Submit Team Dinner expense → APPROVAL_REQUIRED', async () => {
    const res = await request(app)
      .post(`/api/expenses/${rejectedExpenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('APPROVAL_REQUIRED');
  });

  it('E2E-013: Admin rejects with comment "Missing receipts" → REJECTED', async () => {
    const res = await request(app)
      .post(`/api/expenses/${rejectedExpenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Missing receipts' });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('REJECTED');
  });

  it('E2E-014: Rejection history includes comment', async () => {
    const res = await request(app)
      .get(`/api/expenses/${rejectedExpenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];
    const rejectedEntry = history.find((h) => h.action === 'REJECTED');

    expect(res.status).toBe(200);
    expect(rejectedEntry?.comments).toBe('Missing receipts');
  });

  it('E2E-015: Re-fetch all expenses — states are persistent', async () => {
    const low = await request(app)
      .get(`/api/expenses/${lowValueExpenseId}`)
      .set('Authorization', `Bearer ${userToken}`);
    const high = await request(app)
      .get(`/api/expenses/${highValueExpenseId}`)
      .set('Authorization', `Bearer ${userToken}`);
    const rejected = await request(app)
      .get(`/api/expenses/${rejectedExpenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect((low.body as ApiResponse<ExpenseData>).data?.status).toBe('COMPLETED');
    expect((high.body as ApiResponse<ExpenseData>).data?.status).toBe('COMPLETED');
    expect((rejected.body as ApiResponse<ExpenseData>).data?.status).toBe('REJECTED');
  });

  it('E2E-016: User attempting approve returns 403', async () => {
    const res = await request(app)
      .post(`/api/expenses/${rejectedExpenseId}/approve`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({});

    expect(res.status).toBe(403);
    expect((res.body as ApiResponse).error?.message).toBe('Insufficient permissions');
  });

  it('E2E-017: User attempting reject returns 403', async () => {
    const res = await request(app)
      .post(`/api/expenses/${rejectedExpenseId}/reject`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ comments: 'User trying to reject' });

    expect(res.status).toBe(403);
  });

  it('E2E-018: Admin dashboard shows totals including all test expenses', async () => {
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<{ totalExpenses: number; byStatus: Record<string, number> }>;

    expect(res.status).toBe(200);
    expect(body.data?.totalExpenses).toBeGreaterThanOrEqual(3);
    expect(body.data?.byStatus['COMPLETED']).toBeGreaterThanOrEqual(2);
    expect(body.data?.byStatus['REJECTED']).toBeGreaterThanOrEqual(1);
  });

  it('E2E-019: User dashboard shows only own expenses', async () => {
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<{ totalExpenses: number }>;

    expect(res.status).toBe(200);
    // John created exactly 3 test expenses
    expect(body.data?.totalExpenses).toBe(3);
  });

  it('E2E-020: Search expenses by title "Dinner" returns matching results', async () => {
    const res = await request(app)
      .get('/api/expenses?search=Dinner')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data?.every((e) => e.title.toLowerCase().includes('dinner'))).toBe(true);
    expect((body.data ?? []).length).toBeGreaterThanOrEqual(1);
  });

  it('E2E-021: Filter expenses by status REJECTED returns only rejected', async () => {
    const res = await request(app)
      .get('/api/expenses?status=REJECTED')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data?.every((e) => e.status === 'REJECTED')).toBe(true);
    expect((body.data ?? []).length).toBeGreaterThanOrEqual(1);
  });

  it('E2E-022: Paginate with pageSize=1 returns 1 item with correct totalPages', async () => {
    const res = await request(app)
      .get('/api/expenses?page=1&pageSize=1')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect((body.data ?? []).length).toBe(1);
    expect(body.meta?.totalPages).toBe(body.meta?.totalCount);
  });

  it('E2E-023: Validation error on invalid input (amount: 0) returns 400 with field errors', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Invalid', department: 'D', category: 'C', amount: 0, expenseDate: '2026-11-25', priority: 'LOW' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details).toBeDefined();
    expect(Array.isArray(body.error?.details)).toBe(true);
  });
});
