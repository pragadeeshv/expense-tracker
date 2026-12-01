/**
 * SSE (Server-Sent Events) integration tests
 * Test IDs: SSE-001 to SSE-007
 *
 * Requires: seeded DB (npx prisma db seed)
 *
 * Note: SSE tests use the `http` module directly because Supertest doesn't
 * handle streaming responses. Each test opens a real HTTP connection,
 * reads a chunk of data, then destroys the socket.
 */
import http from 'http';
import request from 'supertest';
import { createApp } from '../../src/app';
import { disconnectPrisma } from '../helpers/setup';
import { SEED_USERS, getAuthToken } from '../helpers/factories';

const app = createApp();
let server: http.Server;
let userToken: string;
let adminToken: string;
let serverPort: number;

beforeAll(async () => {
  userToken = await getAuthToken(app, SEED_USERS.john.email, SEED_USERS.john.password);
  adminToken = await getAuthToken(app, SEED_USERS.admin.email, SEED_USERS.admin.password);

  // Start a real HTTP server on a random port
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      serverPort = addr.port;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await disconnectPrisma();
});

/** Opens an SSE connection, collects `chunkCount` text chunks, then destroys the socket. */
function openSseConnection(
  path: string,
  headers: Record<string, string>,
  chunkCount = 1,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: string[] = [];
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: serverPort,
        path,
        method: 'GET',
        headers: { Accept: 'text/event-stream', ...headers },
      },
      (res) => {
        if (res.statusCode !== 200) {
          let body = '';
          res.on('data', (d: Buffer) => { body += d.toString(); });
          res.on('end', () => reject(new Error(`HTTP ${res.statusCode}: ${body}`)));
          return;
        }

        res.on('data', (chunk: Buffer) => {
          chunks.push(chunk.toString());
          if (chunks.length >= chunkCount) {
            req.destroy();
            resolve(chunks.join(''));
          }
        });

        res.on('error', reject);
      },
    );

    req.on('error', (err) => {
      // ECONNRESET is expected after req.destroy()
      if ((err as NodeJS.ErrnoException).code === 'ECONNRESET') {
        resolve(chunks.join(''));
      } else {
        reject(err);
      }
    });

    req.setTimeout(5000, () => {
      req.destroy();
      resolve(chunks.join(''));
    });

    req.end();
  });
}

describe('GET /api/events/stream', () => {
  it('SSE-005: First event on connection is "connected"', async () => {
    const data = await openSseConnection('/api/events/stream', {
      Authorization: `Bearer ${userToken}`,
    });

    expect(data).toContain('event: connected');
    expect(data).toContain('data: {}');
  });

  it('SSE-006: Unauthenticated SSE connection returns 401', async () => {
    const res = await request(app).get('/api/events/stream');

    expect(res.status).toBe(401);
  });

  it('SSE-007: Token via query parameter works', async () => {
    const data = await openSseConnection(
      `/api/events/stream?token=${encodeURIComponent(userToken)}`,
      {},
    );

    expect(data).toContain('event: connected');
  });

  it('SSE admin: Admin can open SSE connection and receives connected event', async () => {
    const data = await openSseConnection('/api/events/stream', {
      Authorization: `Bearer ${adminToken}`,
    });

    expect(data).toContain('event: connected');
    expect(data).toContain('data: {}');
  });
});
