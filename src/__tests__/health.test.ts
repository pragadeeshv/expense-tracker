/**
 * Integration tests for GET /api/health
 *
 * Requires: DATABASE_URL env var pointing to a running PostgreSQL instance.
 */
import request from 'supertest';
import { createApp } from '../app';

interface HealthResponseBody {
  success: boolean;
  data: {
    status: string;
    db: string;
    timestamp: string;
  };
}

describe('GET /api/health', () => {
  const app = createApp();

  it('returns 200 with success true and status ok when DB is reachable', async () => {
    const res = await request(app).get('/api/health');
    const body = res.body as HealthResponseBody;

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
  });
});
