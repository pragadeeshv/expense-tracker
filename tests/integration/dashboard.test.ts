/**
 * Dashboard integration tests
 * Test IDs: DASH-001 to DASH-007
 *
 * Requires: seeded DB (npx prisma db seed)
 */
import request from 'supertest';
import { createApp } from '../../src/app';
import { truncateTables, disconnectPrisma } from '../helpers/setup';
import { SEED_USERS, createTestExpense, getAuthToken } from '../helpers/factories';

const app = createApp();

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

interface DashboardStats {
  totalExpenses: number;
  totalAmount: number;
  byStatus: Record<string, number>;
}

const ALL_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'PROCESSING',
  'APPROVAL_REQUIRED',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
  'FAILED',
];

let userToken: string;
let adminToken: string;

beforeAll(async () => {
  userToken = await getAuthToken(app, SEED_USERS.john.email, SEED_USERS.john.password);
  adminToken = await getAuthToken(app, SEED_USERS.admin.email, SEED_USERS.admin.password);
});

beforeEach(async () => {
  await truncateTables();
});

afterAll(async () => {
  await disconnectPrisma();
});

describe('GET /api/dashboard/stats', () => {
  it('DASH-001: USER sees only own expenses in stats', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    // John creates 3
    await createTestExpense(app, userToken, { title: 'J1' });
    await createTestExpense(app, userToken, { title: 'J2' });
    await createTestExpense(app, userToken, { title: 'J3' });
    // Jane creates 2
    await createTestExpense(app, janeToken, { title: 'Jane1' });
    await createTestExpense(app, janeToken, { title: 'Jane2' });

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<DashboardStats>;

    expect(res.status).toBe(200);
    expect(body.data?.totalExpenses).toBe(3);
  });

  it('DASH-002: ADMIN sees all expenses in stats', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    await createTestExpense(app, userToken, { title: 'J1' });
    await createTestExpense(app, userToken, { title: 'J2' });
    await createTestExpense(app, userToken, { title: 'J3' });
    await createTestExpense(app, janeToken, { title: 'Jane1' });
    await createTestExpense(app, janeToken, { title: 'Jane2' });

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<DashboardStats>;

    expect(res.status).toBe(200);
    expect(body.data?.totalExpenses).toBe(5);
  });

  it('DASH-003: byStatus always contains all 8 status keys', async () => {
    // Even with zero data, all 8 statuses must appear
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<DashboardStats>;

    expect(res.status).toBe(200);
    for (const status of ALL_STATUSES) {
      expect(body.data?.byStatus).toHaveProperty(status);
    }
  });

  it('DASH-004: status counts match database after auto-approval', async () => {
    // Create 2 DRAFT expenses
    await createTestExpense(app, userToken, { amount: 1000 });
    const expenseId2 = await createTestExpense(app, userToken, { amount: 2000 });

    // Submit one — it auto-approves to COMPLETED
    await request(app).post(`/api/expenses/${expenseId2}/submit`).set('Authorization', `Bearer ${userToken}`);

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<DashboardStats>;

    expect(res.status).toBe(200);
    expect(body.data?.byStatus['DRAFT']).toBe(1);
    expect(body.data?.byStatus['COMPLETED']).toBe(1);
  });

  it('DASH-005: totalAmount is correct sum', async () => {
    await createTestExpense(app, userToken, { amount: 1000 });
    await createTestExpense(app, userToken, { amount: 2000 });
    await createTestExpense(app, userToken, { amount: 3000 });

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<DashboardStats>;

    expect(res.status).toBe(200);
    expect(body.data?.totalAmount).toBe(6000);
  });

  it('DASH-006: empty dashboard returns all zeros', async () => {
    // Fresh DB — John has no expenses
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<DashboardStats>;

    expect(res.status).toBe(200);
    expect(body.data?.totalExpenses).toBe(0);
    expect(body.data?.totalAmount).toBe(0);
    for (const status of ALL_STATUSES) {
      expect(body.data?.byStatus[status]).toBe(0);
    }
  });

  it('DASH-007: unauthenticated request returns 401', async () => {
    const res = await request(app).get('/api/dashboard/stats');

    expect(res.status).toBe(401);
  });
});
