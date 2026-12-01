import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './utils/logger';
import { requestId } from './middleware/request-id';
import { errorHandler } from './middleware/error-handler';
import { NotFoundError } from './errors/app-error';
import router from './routes/index';
import { swaggerSpec } from './config/swagger';

/**
 * Express application factory.
 *
 * Returns the configured Express app without starting the HTTP server,
 * so integration tests can import it without binding to a port.
 *
 * Middleware order:
 *   1. requestId   — attaches X-Request-Id before anything else
 *   2. cors        — CORS headers on every response
 *   3. json parser — parses application/json bodies
 *   4. pino-http   — HTTP request/response logging (uses req.id for correlation)
 *   5. API router  — business routes mounted at /api
 *   6. 404 handler — catch-all for unmatched routes
 *   7. errorHandler— converts AppError / unknown errors to JSON responses
 */
export function createApp(): express.Application {
  const app = express();

  // Behind a reverse proxy (nginx in docker-compose), trust X-Forwarded-For so
  // per-client features such as the login rate limit see the real client IP.
  app.set('trust proxy', env.TRUST_PROXY);

  // ── 1. Request ID ─────────────────────────────────────────────────────────
  app.use(requestId);

  // ── 2. CORS ───────────────────────────────────────────────────────────────
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
    }),
  );

  // ── 3. JSON body parser ───────────────────────────────────────────────────
  app.use(express.json());

  // ── 4. HTTP request logging ───────────────────────────────────────────────
  app.use(
    pinoHttp({
      logger,
      customProps: (req) => ({
        requestId: req.id,
      }),
      customLogLevel: (_req, res, err) => {
        if (err !== undefined || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      serializers: {
        req: (req: express.Request) => ({
          method: req.method,
          // SSE clients send the JWT as ?token= — never write it to logs
          url: req.url.replace(/([?&]token=)[^&]*/gi, '$1[REDACTED]'),
          id: req.id,
        }),
        res: (res: express.Response) => ({
          statusCode: res.statusCode,
        }),
      },
    }),
  );

  // ── 5. Swagger UI — served at /api/docs ──────────────────────────────────
  // Helmet without CSP here: Swagger UI's HTML page needs inline styles/scripts.
  app.use('/api/docs', helmet({ contentSecurityPolicy: false }), swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Expense Tracker API Docs',
    swaggerOptions: { persistAuthorization: true },
  }));

  // ── 6. API routes ─────────────────────────────────────────────────────────
  // Security headers (nosniff, frame denial, HSTS, strict CSP, ...). The API is
  // consumed from another origin in development, so allow cross-origin reads.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use('/api', router);

  // ── 7. 404 catch-all (unmatched routes) ───────────────────────────────────
  app.use((_req, _res, next) => {
    next(new NotFoundError('Route'));
  });

  // ── 8. Global error handler ───────────────────────────────────────────────
  app.use(errorHandler);

  return app;
}
