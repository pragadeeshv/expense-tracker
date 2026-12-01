/**
 * User Management integration tests
 * Test IDs: USR-001 to USR-006
 *
 * Requires: seeded DB (npx prisma db seed)
 */
import request from 'supertest';
import { createApp } from '../../src/app';
import { disconnectPrisma } from '../helpers/setup';
import { SEED_USERS, getAuthToken } from '../helpers/factories';

const app = createApp();

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  meta?: { page: number; pageSize: number; totalCount: number; totalPages: number };
  error?: { code: string; message: string };
}

interface UserData {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
}

let adminToken: string;

beforeAll(async () => {
  adminToken = await getAuthToken(app, SEED_USERS.admin.email, SEED_USERS.admin.password);
});

afterAll(async () => {
  await disconnectPrisma();
});

describe('GET /api/users', () => {
  it('USR-001: Admin lists all users — no password_hash in results', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<UserData[]>;

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect((body.data ?? []).length).toBeGreaterThan(0);

    // No password_hash field on any user
    for (const user of body.data ?? []) {
      expect(user).not.toHaveProperty('password_hash');
      expect(user).not.toHaveProperty('passwordHash');
      expect(user.id).toBeDefined();
      expect(user.name).toBeDefined();
      expect(user.email).toBeDefined();
      expect(user.role).toBeDefined();
      expect(user.status).toBeDefined();
    }
  });

  it('USR-006: Pagination returns correct meta', async () => {
    const res = await request(app)
      .get('/api/users?page=1&pageSize=2')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<UserData[]>;

    expect(res.status).toBe(200);
    expect(body.meta?.page).toBe(1);
    expect(body.meta?.pageSize).toBe(2);
    expect((body.meta?.totalCount ?? 0)).toBeGreaterThanOrEqual(3); // john, jane, admin, inactive
  });
});

describe('GET /api/users/:id', () => {
  let targetUserId: number;

  beforeAll(async () => {
    // Get john's ID via the users list
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    const users = (res.body as ApiResponse<UserData[]>).data ?? [];
    const john = users.find((u) => u.email === 'john@example.com');
    targetUserId = john?.id ?? 0;
  });

  it('USR-002: Admin gets user by ID', async () => {
    const res = await request(app)
      .get(`/api/users/${targetUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse<UserData>;

    expect(res.status).toBe(200);
    expect(body.data?.email).toBe('john@example.com');
    expect(body.data).not.toHaveProperty('password_hash');
  });

  it('USR-003: Admin gets non-existent user returns 404', async () => {
    const res = await request(app)
      .get('/api/users/999999')
      .set('Authorization', `Bearer ${adminToken}`);
    const body = res.body as ApiResponse;

    expect(res.status).toBe(404);
    expect(body.error?.message).toContain('not found');
  });
});

describe('PATCH /api/users/:id', () => {
  let targetUserId: number;

  beforeAll(async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    const users = (res.body as ApiResponse<UserData[]>).data ?? [];
    // Use jane to avoid affecting john who is used in other tests
    const jane = users.find((u) => u.email === 'jane@example.com');
    targetUserId = jane?.id ?? 0;
  });

  it('USR-004: Admin updates user status', async () => {
    // Set to INACTIVE
    const res = await request(app)
      .patch(`/api/users/${targetUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' });
    const body = res.body as ApiResponse<UserData>;

    expect(res.status).toBe(200);
    expect(body.data?.status).toBe('INACTIVE');

    // Restore to ACTIVE for other tests
    await request(app)
      .patch(`/api/users/${targetUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
  });

  it('USR-005: Admin updates user role', async () => {
    // Temporarily set to ADMIN
    const res = await request(app)
      .patch(`/api/users/${targetUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'ADMIN' });
    const body = res.body as ApiResponse<UserData>;

    expect(res.status).toBe(200);
    expect(body.data?.role).toBe('ADMIN');

    // Restore to USER
    await request(app)
      .patch(`/api/users/${targetUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'USER' });
  });
});
