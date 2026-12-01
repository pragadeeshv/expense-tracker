/**
 * Audit History integration tests
 * Test IDs: AUDIT-001 to AUDIT-010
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
  error?: { code: string; message: string };
}

interface HistoryEntry {
  id: number;
  action: string;
  fromStatus: string | null;
  toStatus: string;
  comments?: string;
  createdAt: string;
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

describe('GET /api/expenses/:id/history', () => {
  it('AUDIT-001: workflow transitions create history entries', async () => {
    const expenseId = await createTestExpense(app, userToken);
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<HistoryEntry[]>;

    expect(res.status).toBe(200);
    expect((body.data ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('AUDIT-002: history entries are in chronological (ascending) order', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);
    await request(app).post(`/api/expenses/${expenseId}/approve`).set('Authorization', `Bearer ${adminToken}`).send({});

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];

    for (let i = 1; i < history.length; i++) {
      expect(new Date(history[i]!.createdAt).getTime()).toBeGreaterThanOrEqual(
        new Date(history[i - 1]!.createdAt).getTime(),
      );
    }
  });

  it('AUDIT-003: first history entry has null fromStatus and DRAFT toStatus', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];

    expect(history[0]?.fromStatus).toBeNull();
    expect(history[0]?.toStatus).toBe('DRAFT');
    expect(history[0]?.action).toBe('CREATED');
  });

  it('AUDIT-004: each history entry includes performer name and id', async () => {
    const expenseId = await createTestExpense(app, userToken);
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];

    for (const entry of history) {
      expect(entry.performer?.id).toBeDefined();
      expect(entry.performer?.name).toBeDefined();
    }
  });

  it('AUDIT-005: rejection comment is preserved in history', async () => {
    const expenseId = await seedExpenseWithStatus(johnId, ExpenseStatus.APPROVAL_REQUIRED, 5000);
    await request(app)
      .post(`/api/expenses/${expenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Bad receipt' });

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];
    const rejectedEntry = history.find((h) => h.action === 'REJECTED');

    expect(rejectedEntry?.comments).toBe('Bad receipt');
  });

  it('AUDIT-006: auto-approval records AUTO_APPROVED action (not APPROVED)', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 2500 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];
    const actions = history.map((h) => h.action);

    expect(actions).toContain('AUTO_APPROVED');
    expect(actions).not.toContain('APPROVED');
  });

  it('AUDIT-007: manual approval records APPROVED action', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    await request(app).post(`/api/expenses/${expenseId}/submit`).set('Authorization', `Bearer ${userToken}`);
    await request(app).post(`/api/expenses/${expenseId}/approve`).set('Authorization', `Bearer ${adminToken}`).send({});

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);
    const history = (res.body as ApiResponse<HistoryEntry[]>).data ?? [];
    const approvedEntry = history.find((h) => h.action === 'APPROVED');

    expect(approvedEntry).toBeDefined();
  });

  it('AUDIT-008: returns 404 for non-existent expense history', async () => {
    const res = await request(app)
      .get('/api/expenses/999999/history')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(404);
  });

  it('AUDIT-009: USER cannot view another user\'s history', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    const expenseId = await createTestExpense(app, janeToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  it('AUDIT-010: ADMIN can view any expense history', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });
});
