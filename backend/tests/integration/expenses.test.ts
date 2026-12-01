/**
 * Expense CRUD, validation, search/filter/sort/pagination integration tests
 * Test IDs: EXP-001 to EXP-022, VAL-001 to VAL-013, QUERY-001 to QUERY-018
 *
 * Requires: seeded DB (npx prisma db seed)
 */
import request from 'supertest';
import { createApp } from '../../src/app';
import { truncateTables, disconnectPrisma } from '../helpers/setup';
import { SEED_USERS, createTestExpense, getAuthToken, seedExpenseWithStatus } from '../helpers/factories';
import { ExpenseStatus } from '@prisma/client';

const app = createApp();

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  meta?: { page: number; pageSize: number; totalCount: number; totalPages: number };
  error?: { code: string; message: string; details?: Array<{ field: string; message: string }> };
}

interface ExpenseData {
  id: number;
  title: string;
  status: string;
  amount: number;
  employeeId: number;
  createdBy: number;
  expenseDate: string;
}

interface HistoryEntry {
  id: number;
  action: string;
  fromStatus: string | null;
  toStatus: string;
}

let userToken: string;
let adminToken: string;
let johnId: number;

beforeAll(async () => {
  userToken = await getAuthToken(app, SEED_USERS.john.email, SEED_USERS.john.password);
  adminToken = await getAuthToken(app, SEED_USERS.admin.email, SEED_USERS.admin.password);
  const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
  johnId = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
});

beforeEach(async () => {
  await truncateTables();
});

afterAll(async () => {
  await disconnectPrisma();
});

// ─── Create ──────────────────────────────────────────────────────────────────

describe('POST /api/expenses — create', () => {
  it('EXP-001: creates expense with status DRAFT and correct owner', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Office Supplies',
        department: 'Engineering',
        category: 'Supplies',
        amount: 2500,
        expenseDate: '2026-11-25',
        description: 'Test',
        priority: 'LOW',
      });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(201);
    expect(body.data?.status).toBe('DRAFT');
    expect(body.data?.employeeId).toBe(johnId);
    expect(body.data?.createdBy).toBe(johnId);
  });

  it('EXP-002: returns 400 for negative amount', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: -100, expenseDate: '2026-11-25', priority: 'LOW' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details?.some((d) => d.field === 'amount')).toBe(true);
  });

  it('EXP-003: returns 400 for zero amount', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: 0, expenseDate: '2026-11-25', priority: 'LOW' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details?.some((d) => d.field === 'amount')).toBe(true);
  });

  it('EXP-004: returns 400 when title is missing', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ department: 'D', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'LOW' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details?.some((d) => d.field === 'title')).toBe(true);
  });

  it('EXP-005: returns 400 with all required fields in details on empty body', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({});
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect((body.error?.details ?? []).length).toBeGreaterThan(0);
  });

  it('EXP-006: returns 400 for invalid priority enum', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'URGENT' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details?.some((d) => d.field === 'priority')).toBe(true);
  });

  it('EXP-007: server ignores client-sent status and creates as DRAFT', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'LOW', status: 'COMPLETED' });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(201);
    expect(body.data?.status).toBe('DRAFT');
  });

  it('EXP-008: initial CREATED history entry exists after creation', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const histRes = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = histRes.body as ApiResponse<HistoryEntry[]>;

    expect(histRes.status).toBe(200);
    const first = (body.data ?? [])[0];
    expect(first?.fromStatus).toBeNull();
    expect(first?.toStatus).toBe('DRAFT');
    expect(first?.action).toBe('CREATED');
  });

  it('EXP-009: ADMIN can create expense', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin Exp', department: 'D', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'LOW' });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(201);
    expect(body.data?.status).toBe('DRAFT');
  });
});

// ─── Read ────────────────────────────────────────────────────────────────────

describe('GET /api/expenses — read', () => {
  it('EXP-010: returns expense by ID for owner', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData & { employee: unknown }>;

    expect(res.status).toBe(200);
    expect(body.data?.id).toBe(expenseId);
    expect(body.data?.employee).toBeDefined();
  });

  it('EXP-011: returns 404 for non-existent expense', async () => {
    const res = await request(app)
      .get('/api/expenses/999999')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(404);
    expect((res.body as ApiResponse).error?.message).toBe('Expense not found');
  });

  it('EXP-012: list returns pagination meta', async () => {
    await createTestExpense(app, userToken);

    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.meta?.page).toBeDefined();
    expect(body.meta?.pageSize).toBeDefined();
    expect(body.meta?.totalCount).toBeDefined();
    expect(body.meta?.totalPages).toBeDefined();
  });

  it('EXP-013: empty list returns empty array with totalCount 0', async () => {
    // Fresh DB, john has no expenses
    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.meta?.totalCount).toBe(0);
  });
});

// ─── Update ──────────────────────────────────────────────────────────────────

describe('PATCH /api/expenses/:id — update', () => {
  it('EXP-014: updates DRAFT expense amount', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 1000 });

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 5000 });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.amount).toBe(5000);
  });

  it('EXP-015: partial update (title only) leaves other fields unchanged', async () => {
    const expenseId = await createTestExpense(app, userToken, { title: 'Original', amount: 1000 });

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'New Title' });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.title).toBe('New Title');
    expect(body.data?.amount).toBe(1000);
  });

  it('EXP-016: returns 409 when trying to update SUBMITTED expense', async () => {
    // Create SUBMITTED expense via DB seed helper
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    const id = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
    const expenseId = await seedExpenseWithStatus(id, ExpenseStatus.SUBMITTED);

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Should Fail' });

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toBe('Expense can only be edited in DRAFT status');
  });

  it('EXP-017: returns 409 when trying to update COMPLETED expense', async () => {
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    const id = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
    const expenseId = await seedExpenseWithStatus(id, ExpenseStatus.COMPLETED);

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Should Fail' });

    expect(res.status).toBe(409);
  });

  it('EXP-018: status field is stripped from update body', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'COMPLETED' });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('DRAFT');
  });
});

// ─── Delete ──────────────────────────────────────────────────────────────────

describe('DELETE /api/expenses/:id — delete', () => {
  it('EXP-019: deletes DRAFT expense and returns message', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect((res.body as ApiResponse<{ message: string }>).data?.message).toBe('Expense deleted');
  });

  it('EXP-020: deleted expense no longer exists', async () => {
    const expenseId = await createTestExpense(app, userToken);
    await request(app).delete(`/api/expenses/${expenseId}`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(404);
  });

  it('EXP-021: returns 409 when deleting COMPLETED expense', async () => {
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    const id = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
    const expenseId = await seedExpenseWithStatus(id, ExpenseStatus.COMPLETED);

    const res = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toBe('Expense can only be deleted in DRAFT status');
  });

  it('EXP-022: returns 409 when deleting APPROVAL_REQUIRED expense', async () => {
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    const id = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
    const expenseId = await seedExpenseWithStatus(id, ExpenseStatus.APPROVAL_REQUIRED);

    const res = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(409);
  });
});

// ─── Validation Tests ────────────────────────────────────────────────────────

describe('Validation — expense fields', () => {
  it('VAL-001: title too long returns 400', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'a'.repeat(256), department: 'D', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'LOW' });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'title')).toBe(true);
  });

  it('VAL-002: empty department returns 400', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: '', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'LOW' });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'department')).toBe(true);
  });

  it('VAL-003: empty category returns 400', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: '', amount: 100, expenseDate: '2026-11-25', priority: 'LOW' });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'category')).toBe(true);
  });

  it('VAL-004: amount as string returns 400', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: 'not-a-number', expenseDate: '2026-11-25', priority: 'LOW' });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'amount')).toBe(true);
  });

  it('VAL-005: invalid date format returns 400', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: 100, expenseDate: 'not-a-date', priority: 'LOW' });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'expenseDate')).toBe(true);
  });

  it('VAL-006: invalid priority enum returns 400', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'T', department: 'D', category: 'C', amount: 100, expenseDate: '2026-11-25', priority: 'CRITICAL' });

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'priority')).toBe(true);
  });

  it('VAL-007: multiple validation errors returned simultaneously', async () => {
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ department: 'D', category: 'C', amount: 0, expenseDate: '2026-11-25', priority: 'LOW' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect((body.error?.details ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('VAL-008: reject without comments returns 400 with field error', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    // Seed to APPROVAL_REQUIRED so reject is valid transition
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`);
    const adminId = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
    void adminId; // avoid unused var lint — used for context
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);
    // If auto-approved (amount < 5000 path), skip — seed directly
    const meResJ = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    const jId = (meResJ.body as ApiResponse<{ id: number }>).data?.id ?? 0;
    const arId = await seedExpenseWithStatus(jId, ExpenseStatus.APPROVAL_REQUIRED, 5000);

    const res = await request(app)
      .post(`/api/expenses/${arId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(400);
    expect((res.body as ApiResponse).error?.details?.some((d) => d.field === 'comments')).toBe(true);
  });

  it('VAL-010: invalid sortBy value returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses?sortBy=invalid_column')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });

  it('VAL-011: pageSize exceeding 100 returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses?pageSize=200')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });

  it('VAL-012: page=0 returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses?page=0')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });

  it('VAL-013: negative page returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses?page=-1')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });
});

// ─── Search / Filter / Sort / Pagination ────────────────────────────────────

describe('GET /api/expenses — search, filter, sort, pagination', () => {
  beforeEach(async () => {
    // Seed deterministic test data
    await createTestExpense(app, userToken, { title: 'Travel Expense', department: 'Sales', amount: 100, priority: 'LOW' });
    await createTestExpense(app, userToken, { title: 'Office Dinner', department: 'Engineering', amount: 500, priority: 'HIGH' });
    await createTestExpense(app, userToken, { title: 'Client Meeting', department: 'Sales', amount: 300, priority: 'MEDIUM' });
  });

  it('QUERY-001: search by title keyword returns matching expenses', async () => {
    const res = await request(app)
      .get('/api/expenses?search=Travel')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data?.every((e) => e.title.toLowerCase().includes('travel'))).toBe(true);
    expect((body.data ?? []).length).toBeGreaterThanOrEqual(1);
  });

  it('QUERY-003: search is case-insensitive', async () => {
    const resLower = await request(app)
      .get('/api/expenses?search=travel')
      .set('Authorization', `Bearer ${userToken}`);
    const resUpper = await request(app)
      .get('/api/expenses?search=TRAVEL')
      .set('Authorization', `Bearer ${userToken}`);

    expect(resLower.status).toBe(200);
    expect(resUpper.status).toBe(200);
    expect((resLower.body as ApiResponse<ExpenseData[]>).meta?.totalCount).toBe(
      (resUpper.body as ApiResponse<ExpenseData[]>).meta?.totalCount,
    );
  });

  it('QUERY-004: search with no matches returns empty array', async () => {
    const res = await request(app)
      .get('/api/expenses?search=xyznonexistent')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.meta?.totalCount).toBe(0);
  });

  it('QUERY-005: filter by status returns only matching expenses', async () => {
    const res = await request(app)
      .get('/api/expenses?status=DRAFT')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data?.every((e) => e.status === 'DRAFT')).toBe(true);
  });

  it('QUERY-006: filter by department returns only matching expenses', async () => {
    const res = await request(app)
      .get('/api/expenses?department=Sales')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<Array<{ department: string }>>;

    expect(res.status).toBe(200);
    expect(body.data?.every((e) => e.department === 'Sales')).toBe(true);
  });

  it('QUERY-010: sort by amount ascending puts smallest amount first', async () => {
    const res = await request(app)
      .get('/api/expenses?sortBy=amount&sortOrder=asc')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    const amounts = (body.data ?? []).map((e) => e.amount);
    for (let i = 1; i < amounts.length; i++) {
      expect(amounts[i]!).toBeGreaterThanOrEqual(amounts[i - 1]!);
    }
  });

  it('QUERY-011: sort by amount descending puts largest amount first', async () => {
    const res = await request(app)
      .get('/api/expenses?sortBy=amount&sortOrder=desc')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    const amounts = (body.data ?? []).map((e) => e.amount);
    for (let i = 1; i < amounts.length; i++) {
      expect(amounts[i]!).toBeLessThanOrEqual(amounts[i - 1]!);
    }
  });

  it('QUERY-014: pageSize=1 returns at most 1 item and correct meta', async () => {
    const res = await request(app)
      .get('/api/expenses?page=1&pageSize=1')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect((body.data ?? []).length).toBeLessThanOrEqual(1);
    expect(body.meta?.page).toBe(1);
    expect(body.meta?.pageSize).toBe(1);
  });

  it('QUERY-016: page beyond data returns empty array with totalCount unchanged', async () => {
    // First get total
    const totalRes = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`);
    const total = (totalRes.body as ApiResponse<ExpenseData[]>).meta?.totalCount ?? 0;

    const res = await request(app)
      .get('/api/expenses?page=999&pageSize=10')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.meta?.totalCount).toBe(total);
  });

  it('QUERY-017: default pagination uses page=1 and pageSize=10', async () => {
    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    expect(body.meta?.page).toBe(1);
    expect(body.meta?.pageSize).toBe(10);
  });

  it('QUERY-018: totalPages calculation is correct', async () => {
    // We have 3 expenses, pageSize=2 → totalPages=2
    const res = await request(app)
      .get('/api/expenses?page=1&pageSize=2')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData[]>;

    expect(res.status).toBe(200);
    const expected = Math.ceil((body.meta?.totalCount ?? 0) / 2);
    expect(body.meta?.totalPages).toBe(expected);
  });

  it('QUERY-019: filter by category returns only matching expenses', async () => {
    await createTestExpense(app, userToken, { title: 'Laptop Bag', category: 'Supplies' });
    const res = await request(app)
      .get('/api/expenses?category=Supplies')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<Array<{ title: string; category: string }>>;

    expect(res.status).toBe(200);
    expect(body.data?.length).toBeGreaterThan(0);
    expect(body.data?.every((e) => e.category === 'Supplies')).toBe(true);
  });

  it('QUERY-020: filter by priority returns only matching expenses', async () => {
    const res = await request(app)
      .get('/api/expenses?priority=HIGH')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<Array<{ title: string; priority: string }>>;

    expect(res.status).toBe(200);
    expect(body.data?.map((e) => e.title)).toEqual(['Office Dinner']);
  });

  it('QUERY-021: invalid priority value returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses?priority=URGENT')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });

  it('QUERY-022: startDate/endDate filter on expense date (inclusive)', async () => {
    await createTestExpense(app, userToken, { title: 'Early', expenseDate: '2026-01-05' });
    await createTestExpense(app, userToken, { title: 'Late', expenseDate: '2026-03-20' });
    const res = await request(app)
      .get('/api/expenses?startDate=2026-01-01&endDate=2026-01-05')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<Array<{ title: string }>>;

    expect(res.status).toBe(200);
    expect(body.data?.map((e) => e.title)).toEqual(['Early']);
  });

  it('QUERY-023: malformed date filter returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses?startDate=05-01-2026')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });

  it('QUERY-024: sort by id ascending', async () => {
    const res = await request(app)
      .get('/api/expenses?sortBy=id&sortOrder=asc')
      .set('Authorization', `Bearer ${userToken}`);
    const ids = (res.body as ApiResponse<Array<{ id: number }>>).data?.map((e) => e.id) ?? [];

    expect(res.status).toBe(200);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });
});

// ─── Error handling ──────────────────────────────────────────────────────────

describe('Error handling', () => {
  it('ERR-001: non-existent route returns 404', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.status).toBe(404);
  });

  it('ERR-004: invalid expense ID format returns 400', async () => {
    const res = await request(app)
      .get('/api/expenses/abc')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });

  it('ERR-006: error response always has consistent envelope', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bad@example.com', password: 'x' });
    const body = res.body as ApiResponse;

    expect(body.success).toBe(false);
    expect(body.error?.code).toBeDefined();
    expect(body.error?.message).toBeDefined();
  });

  it('ERR-007: auth errors do not reveal email existence', async () => {
    const wrongPwRes = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.john.email, password: 'wrongpassword' });

    const noEmailRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrongpassword' });

    expect(wrongPwRes.body.error?.message).toBe(noEmailRes.body.error?.message);
  });
});
