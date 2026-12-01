/**
 * Workflow Engine integration tests
 * Test IDs: WF-001 to WF-013, THRESH-001 to THRESH-005,
 *           WF-006 (concurrency/idempotency), CONC-001
 *
 * Requires: seeded DB (npx prisma db seed)
 */
import request from 'supertest';
import { createApp } from '../../src/app';
import { truncateTables, disconnectPrisma } from '../helpers/setup';
import {
  SEED_USERS,
  createTestExpense,
  createAndSubmitExpense,
  getAuthToken,
  seedExpenseWithStatus,
} from '../helpers/factories';
import { ExpenseStatus } from '@prisma/client';

const app = createApp();

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

interface ExpenseData {
  id: number;
  status: string;
}

interface HistoryEntry {
  id: number;
  action: string;
  fromStatus: string | null;
  toStatus: string;
  comments?: string;
  performer?: { id: number; name: string };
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

// ─── Helper ──────────────────────────────────────────────────────────────────

async function getHistory(expenseId: number, token: string): Promise<HistoryEntry[]> {
  const res = await request(app)
    .get(`/api/expenses/${expenseId}/history`)
    .set('Authorization', `Bearer ${token}`);
  return (res.body as ApiResponse<HistoryEntry[]>).data ?? [];
}

// ─── Auto-Approval Path (amount < ₹5,000) ───────────────────────────────────

describe('Auto-approval path — amount below threshold', () => {
  it('WF-001: submit ₹4,999 expense transitions to COMPLETED immediately', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 4999 });

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('COMPLETED');
  });

  it('WF-001a: auto-approved expense has 5 history entries', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 4999 });
    await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    const history = await getHistory(expenseId, userToken);
    // CREATED + SUBMITTED + PROCESSING + AUTO_APPROVED + COMPLETED
    expect(history.length).toBe(5);
  });

  it('WF-001b: auto-approval history actions are in correct order', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 4999 });
    await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    const history = await getHistory(expenseId, userToken);
    const actions = history.map((h) => h.action);

    expect(actions[0]).toBe('CREATED');
    expect(actions[1]).toBe('SUBMITTED');
    expect(actions[2]).toBe('PROCESSING');
    expect(actions[3]).toBe('AUTO_APPROVED');
    expect(actions[4]).toBe('COMPLETED');
  });
});

// ─── Manual Approval Path (amount >= ₹5,000) ────────────────────────────────

describe('Manual approval path — amount at or above threshold', () => {
  it('WF-002: submit ₹5,000 expense transitions to APPROVAL_REQUIRED', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('APPROVAL_REQUIRED');
  });

  it('WF-002a: manual-path expense has 4 history entries', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    const history = await getHistory(expenseId, userToken);
    // CREATED + SUBMITTED + PROCESSING + APPROVAL_REQUESTED
    expect(history.length).toBe(4);
  });

  it('WF-002b: submit ₹12,500 expense transitions to APPROVAL_REQUIRED', async () => {
    const { status } = await createAndSubmitExpense(app, userToken, { amount: 12500 });
    expect(status).toBe('APPROVAL_REQUIRED');
  });
});

// ─── Admin Approve ───────────────────────────────────────────────────────────

describe('Admin approve workflow', () => {
  it('WF-003: admin approves APPROVAL_REQUIRED expense → COMPLETED', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('COMPLETED');
  });

  it('WF-003a: approved expense has 6 total history entries', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);
    await request(app).post(`/api/expenses/${expenseId}/approve`).set('Authorization', `Bearer ${adminToken}`).send({});

    const history = await getHistory(expenseId, userToken);
    // CREATED + SUBMITTED + PROCESSING + APPROVAL_REQUESTED + APPROVED + COMPLETED
    expect(history.length).toBe(6);
  });

  it('WF-003b: approve with optional comment is stored in history', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);
    await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Looks good' });

    const history = await getHistory(expenseId, userToken);
    const approvedEntry = history.find((h) => h.action === 'APPROVED');

    expect(approvedEntry).toBeDefined();
    expect(approvedEntry?.comments).toBe('Looks good');
  });
});

// ─── Admin Reject ────────────────────────────────────────────────────────────

describe('Admin reject workflow', () => {
  let arExpenseId: number;

  beforeEach(async () => {
    arExpenseId = await seedExpenseWithStatus(johnId, ExpenseStatus.APPROVAL_REQUIRED, 5000);
  });

  it('WF-004: reject without comment returns 400', async () => {
    const res = await request(app)
      .post(`/api/expenses/${arExpenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    const body = res.body as ApiResponse & { error?: { details?: Array<{ field: string; message: string }> } };

    expect(res.status).toBe(400);
    // Validation middleware returns "Validation failed" with details containing the field error
    expect(body.error?.details?.some((d) => d.field === 'comments')).toBe(true);
  });

  it('WF-005: reject with comment transitions to REJECTED', async () => {
    const res = await request(app)
      .post(`/api/expenses/${arExpenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Missing receipts' });
    const body = res.body as ApiResponse<ExpenseData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('REJECTED');
  });

  it('WF-005a: rejection comment is preserved in history', async () => {
    await request(app)
      .post(`/api/expenses/${arExpenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Missing receipts' });

    const history = await getHistory(arExpenseId, userToken);
    const rejectedEntry = history.find((h) => h.action === 'REJECTED');

    expect(rejectedEntry).toBeDefined();
    expect(rejectedEntry?.comments).toBe('Missing receipts');
  });

  it('WF-005b: REJECTED is terminal — cannot re-submit', async () => {
    await request(app)
      .post(`/api/expenses/${arExpenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Bad receipt' });

    const res = await request(app)
      .post(`/api/expenses/${arExpenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from REJECTED');
  });

  it('WF-005c: REJECTED is terminal — cannot approve', async () => {
    await request(app)
      .post(`/api/expenses/${arExpenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Bad receipt' });

    const res = await request(app)
      .post(`/api/expenses/${arExpenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(409);
  });
});

// ─── Invalid Transitions ─────────────────────────────────────────────────────

describe('Invalid transitions', () => {
  it('WF-008: submit already SUBMITTED expense returns 409', async () => {
    const expenseId = await seedExpenseWithStatus(johnId, ExpenseStatus.SUBMITTED);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from SUBMITTED');
  });

  it('WF-009: submit COMPLETED expense returns 409', async () => {
    const expenseId = await seedExpenseWithStatus(johnId, ExpenseStatus.COMPLETED);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from COMPLETED');
  });

  it('WF-010: approve DRAFT expense returns 409', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from DRAFT');
  });

  it('WF-011: approve COMPLETED expense returns 409', async () => {
    const expenseId = await seedExpenseWithStatus(johnId, ExpenseStatus.COMPLETED);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from COMPLETED');
  });

  it('WF-012: reject DRAFT expense returns 409', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Invalid state' });

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from DRAFT');
  });

  it('WF-013: reject COMPLETED expense returns 409', async () => {
    const expenseId = await seedExpenseWithStatus(johnId, ExpenseStatus.COMPLETED);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Invalid state' });

    expect(res.status).toBe(409);
    expect((res.body as ApiResponse).error?.message).toContain('Cannot transition from COMPLETED');
  });
});

// ─── Threshold Edge Cases ─────────────────────────────────────────────────────

describe('Threshold boundary values', () => {
  it('THRESH-001: ₹0.01 auto-approves to COMPLETED', async () => {
    const { status } = await createAndSubmitExpense(app, userToken, { amount: 0.01 });
    expect(status).toBe('COMPLETED');
  });

  it('THRESH-002: ₹4,999.99 auto-approves to COMPLETED', async () => {
    const { status } = await createAndSubmitExpense(app, userToken, { amount: 4999.99 });
    expect(status).toBe('COMPLETED');
  });

  it('THRESH-003: ₹5,000.00 goes to APPROVAL_REQUIRED', async () => {
    const { status } = await createAndSubmitExpense(app, userToken, { amount: 5000.0 });
    expect(status).toBe('APPROVAL_REQUIRED');
  });

  it('THRESH-004: ₹5,000.01 goes to APPROVAL_REQUIRED', async () => {
    const { status } = await createAndSubmitExpense(app, userToken, { amount: 5000.01 });
    expect(status).toBe('APPROVAL_REQUIRED');
  });

  it('THRESH-005: ₹99,999.99 goes to APPROVAL_REQUIRED', async () => {
    const { status } = await createAndSubmitExpense(app, userToken, { amount: 99999.99 });
    expect(status).toBe('APPROVAL_REQUIRED');
  });
});

// ─── Concurrency & Idempotency ───────────────────────────────────────────────

describe('Concurrency and idempotency', () => {
  it('WF-006: duplicate approval attempt returns 409', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);
    await request(app).post(`/api/expenses/${expenseId}/approve`).set('Authorization', `Bearer ${adminToken}`).send({});

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(409);
  });

  it('WF-006a: duplicate submit returns 409', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(409);
  });

  it('WF-007: concurrent approve+reject — exactly one succeeds', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);

    // Fire approve and reject simultaneously
    const [approveRes, rejectRes] = await Promise.all([
      request(app)
        .post(`/api/expenses/${expenseId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post(`/api/expenses/${expenseId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ comments: 'Race condition test' }),
    ]);

    const statuses = [approveRes.status, rejectRes.status];
    const successCount = statuses.filter((s) => s === 200).length;
    const failCount = statuses.filter((s) => s === 409).length;

    expect(successCount).toBe(1);
    expect(failCount).toBe(1);
  });

  it('WF-007a: concurrent submits — exactly one succeeds, history written once', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 100 });

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`),
      ),
    );

    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(4);

    // CREATED + the 4 auto-approval entries — never duplicated
    const historyRes = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (historyRes.body as ApiResponse<HistoryEntry[]>).data ?? [];
    expect(history).toHaveLength(5);
    expect(history.filter((h) => h.action === 'SUBMITTED')).toHaveLength(1);
  });

  it('CONC-001: double-delete returns 404 on second attempt', async () => {
    const expenseId = await createTestExpense(app, userToken);
    await request(app).delete(`/api/expenses/${expenseId}`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(404);
  });
});
