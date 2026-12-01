/**
 * Integration tests for auth endpoints:
 *   POST /api/auth/login
 *   GET  /api/auth/me
 *
 * Requires: DATABASE_URL env var pointing to a running PostgreSQL instance with
 * seeded data (run `npx prisma db seed` before executing these tests).
 *
 * Seeded credentials used:
 *   Admin  — email: admin@example.com  password: admin123
 *   User   — email: john@example.com   password: password123
 */
import request from 'supertest';
import { createApp } from '../app';

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

interface LoginData {
  token: string;
  user: { id: string; email: string; role: string };
}

interface UserData {
  id: string;
  email: string;
  name: string;
  role: string;
}

describe('Auth endpoints', () => {
  const app = createApp();

  describe('POST /api/auth/login', () => {
    it('returns 200 with a JWT token on valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'admin123',
      });
      const body = res.body as ApiResponse<LoginData>;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data).toHaveProperty('token');
      expect(typeof body.data?.token).toBe('string');
    });

    it('returns 401 on invalid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'wrongpassword',
      });
      const body = res.body as ApiResponse;

      expect(res.status).toBe(401);
      expect(body.success).toBe(false);
    });

    it('returns 401 on unknown email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'admin123',
      });
      const body = res.body as ApiResponse;

      expect(res.status).toBe(401);
      expect(body.success).toBe(false);
    });
  });

  describe('GET /api/auth/me', () => {
    let token: string;

    beforeAll(async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'admin123',
      });
      const body = res.body as ApiResponse<LoginData>;
      token = body.data?.token ?? '';
    });

    it('returns 200 with the authenticated user when a valid token is provided', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      const body = res.body as ApiResponse<UserData>;

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data?.email).toBe('admin@example.com');
    });

    it('returns 401 when no token is provided', async () => {
      const res = await request(app).get('/api/auth/me');
      const body = res.body as ApiResponse;

      expect(res.status).toBe(401);
      expect(body.success).toBe(false);
    });

    it('returns 401 when an invalid token is provided', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here');
      const body = res.body as ApiResponse;

      expect(res.status).toBe(401);
      expect(body.success).toBe(false);
    });
  });
});
