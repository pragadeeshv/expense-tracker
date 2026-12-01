/**
 * Security hardening tests: HTTP security headers and login rate limiting.
 * Test IDs: SEC-001 to SEC-006
 */
import express from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createLoginRateLimiter } from '../../src/middleware/rate-limit';
import { errorHandler } from '../../src/middleware/error-handler';
import { UnauthorizedError } from '../../src/errors/app-error';
import { disconnectPrisma } from '../helpers/setup';

const app = createApp();

afterAll(async () => {
  await disconnectPrisma();
});

describe('Security headers (helmet)', () => {
  it('SEC-001: API responses carry standard security headers', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('SEC-002: API can still be read cross-origin by the frontend (CORP cross-origin)', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');

    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('SEC-003: Swagger UI is served without the strict CSP that would break it', async () => {
    const res = await request(app).get('/api/docs/');

    expect(res.status).toBe(200);
    expect(res.headers['content-security-policy']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('Login rate limiting', () => {
  /** Minimal app: the limiter in front of a login route with a fixed outcome. */
  function appWithLimiter(max: number, outcome: 'fail' | 'succeed') {
    const testApp = express();
    testApp.post('/login', createLoginRateLimiter({ max, windowMs: 60_000 }), (_req, res, next) => {
      if (outcome === 'fail') return next(new UnauthorizedError('Invalid email or password'));
      res.json({ success: true });
    });
    testApp.use(errorHandler);
    return testApp;
  }

  it('SEC-004: blocks a client after too many failed attempts with a 429 JSON error', async () => {
    const limited = appWithLimiter(3, 'fail');

    for (let i = 0; i < 3; i++) {
      expect((await request(limited).post('/login')).status).toBe(401);
    }
    const blocked = await request(limited).post('/login');

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      error: { code: 'TOO_MANY_REQUESTS', message: 'Too many failed login attempts. Please try again later.' },
    });
    expect(blocked.headers['ratelimit-policy']).toBeDefined();
  });

  it('SEC-005: successful logins are not counted, so real users are never locked out', async () => {
    const limited = appWithLimiter(2, 'succeed');

    for (let i = 0; i < 6; i++) {
      expect((await request(limited).post('/login')).status).toBe(200);
    }
  });

  it('SEC-006: the real login endpoint is not limited in the test environment', async () => {
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post('/api/auth/login').send({ email: 'john@example.com', password: 'wrong' });
      expect(res.status).toBe(401);
    }
  });
});
