/**
 * Authentication & Authorization (RBAC) integration tests
 * Test IDs: AUTH-001 to AUTH-015, RBAC-001 to RBAC-016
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
  error?: { code: string; message: string; details?: Array<{ field: string; message: string }> };
}

interface LoginData {
  token: string;
  user: { id: number; email: string; role: string };
}

beforeEach(async () => {
  await truncateTables();
});

afterAll(async () => {
  await disconnectPrisma();
});

// ─── Authentication Tests ────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  it('AUTH-001: returns 200 with JWT and user on valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.john.email, password: SEED_USERS.john.password });
    const body = res.body as ApiResponse<LoginData>;

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(typeof body.data?.token).toBe('string');
    expect(body.data?.token.length).toBeGreaterThan(0);
    expect(body.data?.user.id).toBeDefined();
    expect(body.data?.user.role).toBe('USER');
  });

  it('AUTH-002: returns 401 on invalid password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.john.email, password: 'wrongpassword' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(401);
    expect(body.error?.message).toBe('Invalid email or password');
  });

  it('AUTH-003: returns 401 on non-existent email (same message as wrong password)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'anypassword' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(401);
    expect(body.error?.message).toBe('Invalid email or password');
  });

  it('AUTH-004: returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ password: 'password123' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.code).toBe('BAD_REQUEST');
    expect(body.error?.details?.some((d) => d.field === 'email')).toBe(true);
  });

  it('AUTH-005: returns 400 when password is missing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.john.email });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details?.some((d) => d.field === 'password')).toBe(true);
  });

  it('AUTH-006: returns 400 with both fields in details on empty body', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    const fields = body.error?.details?.map((d) => d.field) ?? [];
    expect(fields).toContain('email');
    expect(fields).toContain('password');
  });

  it('AUTH-007: returns 400 on invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'pass' });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(400);
    expect(body.error?.details?.some((d) => d.field === 'email')).toBe(true);
  });

  it('AUTH-008: returns 401 for inactive user login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.inactive.email, password: SEED_USERS.inactive.password });
    const body = res.body as ApiResponse;

    expect(res.status).toBe(401);
    expect(body.error?.message).toBe('Account is inactive');
  });

  it('AUTH-014: login response does not contain password_hash or passwordHash', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.john.email, password: SEED_USERS.john.password });
    const body = res.body as ApiResponse<LoginData & Record<string, unknown>>;

    expect(res.status).toBe(200);
    const user = body.data?.user as Record<string, unknown> | undefined;
    expect(user).not.toHaveProperty('password_hash');
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('AUTH-015: admin login returns role ADMIN', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_USERS.admin.email, password: SEED_USERS.admin.password });
    const body = res.body as ApiResponse<LoginData>;

    expect(res.status).toBe(200);
    expect(body.data?.user.role).toBe('ADMIN');
  });
});

describe('GET /api/auth/me', () => {
  let userToken: string;

  beforeAll(async () => {
    userToken = await getAuthToken(app, SEED_USERS.john.email, SEED_USERS.john.password);
  });

  it('AUTH-009: returns 200 with user data on valid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<Record<string, unknown>>;

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data?.id).toBeDefined();
    expect(body.data?.name).toBeDefined();
    expect(body.data?.email).toBe(SEED_USERS.john.email);
    expect(body.data?.role).toBeDefined();
    expect(body.data).not.toHaveProperty('password_hash');
    expect(body.data).not.toHaveProperty('passwordHash');
  });

  it('AUTH-010: returns 401 with no Authorization header', async () => {
    const res = await request(app).get('/api/auth/me');
    const body = res.body as ApiResponse;

    expect(res.status).toBe(401);
    expect(body.error?.message).toBe('Missing or malformed authorization header');
  });

  it('AUTH-011: returns 401 with expired/invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');
    const body = res.body as ApiResponse;

    expect(res.status).toBe(401);
    expect(body.error?.message).toBe('Invalid or expired token');
  });

  it('AUTH-013: returns 401 when Bearer prefix is missing', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', userToken);
    const body = res.body as ApiResponse;

    expect(res.status).toBe(401);
    expect(body.error?.message).toBe('Missing or malformed authorization header');
  });
});

// ─── RBAC Tests ──────────────────────────────────────────────────────────────

describe('RBAC — role-based access control', () => {
  let userToken: string;
  let adminToken: string;
  let johnId: number;

  beforeAll(async () => {
    userToken = await getAuthToken(app, SEED_USERS.john.email, SEED_USERS.john.password);
    adminToken = await getAuthToken(app, SEED_USERS.admin.email, SEED_USERS.admin.password);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    johnId = (meRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;
  });

  it('RBAC-001: USER calling GET /users returns 403', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect((res.body as ApiResponse).error?.message).toBe('Insufficient permissions');
  });

  it('RBAC-002: USER calling GET /users/:id returns 403', async () => {
    const res = await request(app)
      .get('/api/users/1')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  it('RBAC-003: USER calling PATCH /users/:id returns 403', async () => {
    const res = await request(app)
      .patch('/api/users/1')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'INACTIVE' });

    expect(res.status).toBe(403);
  });

  it('RBAC-004: USER calling POST /expenses/:id/approve returns 403', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    const res = await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect((res.body as ApiResponse).error?.message).toBe('Insufficient permissions');
  });

  it('RBAC-005: USER calling POST /expenses/:id/reject returns 403', async () => {
    const expenseId = await createTestExpense(app, userToken, { amount: 5000 });
    const res = await request(app)
      .post(`/api/expenses/${expenseId}/reject`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ comments: 'test' });

    expect(res.status).toBe(403);
  });

  it('RBAC-006: USER cannot access another user\'s expense (GET)', async () => {
    // Create expense as Jane
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    const expenseId = await createTestExpense(app, janeToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect((res.body as ApiResponse).error?.message).toBe('You can only access your own expenses');
  });

  it('RBAC-007: USER cannot edit another user\'s expense', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    const expenseId = await createTestExpense(app, janeToken);

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Hijacked' });

    expect(res.status).toBe(403);
  });

  it('RBAC-008: USER cannot delete another user\'s expense', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    const expenseId = await createTestExpense(app, janeToken);

    const res = await request(app)
      .delete(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  it('RBAC-009: USER cannot submit another user\'s expense', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    const expenseId = await createTestExpense(app, janeToken);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  it('RBAC-010: USER cannot view another user\'s expense history', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    const expenseId = await createTestExpense(app, janeToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}/history`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  it('RBAC-011: ADMIN can access any user\'s expense', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .get(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it('RBAC-012: ADMIN can edit any DRAFT expense', async () => {
    const expenseId = await createTestExpense(app, userToken);

    const res = await request(app)
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin Edited' });

    expect(res.status).toBe(200);
  });

  it('RBAC-013: ADMIN cannot approve own expense', async () => {
    // Admin creates their own expense and submits it via DB (above threshold)
    const adminRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = (adminRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;

    const expenseId = await seedExpenseWithStatus(adminId, ExpenseStatus.APPROVAL_REQUIRED, 5000);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(403);
    expect((res.body as ApiResponse).error?.message).toBe('Cannot approve your own expense');
  });

  it('RBAC-014: ADMIN cannot reject own expense', async () => {
    const adminRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = (adminRes.body as ApiResponse<{ id: number }>).data?.id ?? 0;

    const expenseId = await seedExpenseWithStatus(adminId, ExpenseStatus.APPROVAL_REQUIRED, 5000);

    const res = await request(app)
      .post(`/api/expenses/${expenseId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Self rejection' });

    expect(res.status).toBe(403);
    expect((res.body as ApiResponse).error?.message).toBe('Cannot reject your own expense');
  });

  it('RBAC-015: USER list shows only own expenses', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    await createTestExpense(app, userToken, { title: 'John expense' });
    await createTestExpense(app, janeToken, { title: 'Jane expense' });

    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`);
    const body = res.body as ApiResponse<Array<{ employeeId: number }>>;

    expect(res.status).toBe(200);
    const ids = new Set((body.data ?? []).map((e) => e.employeeId));
    expect(ids.size).toBe(1);
    expect(ids.has(johnId)).toBe(true);
  });

  it('RBAC-016: ADMIN list shows all expenses', async () => {
    const janeToken = await getAuthToken(app, SEED_USERS.jane.email, SEED_USERS.jane.password);
    await createTestExpense(app, userToken, { title: 'John expense' });
    await createTestExpense(app, janeToken, { title: 'Jane expense' });

    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<Array<{ employeeId: number }>>;

    expect(res.status).toBe(200);
    const ids = new Set((body.data ?? []).map((e) => e.employeeId));
    expect(ids.size).toBeGreaterThanOrEqual(2);
  });
});
