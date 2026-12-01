import rateLimit from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { TooManyRequestsError } from '../errors/app-error';

interface LoginRateLimitOptions {
  /** Failed attempts allowed per client within the window */
  max: number;
  windowMs: number;
}

/**
 * Limits failed login attempts per client IP to slow down password guessing.
 * Successful logins are not counted, so a real user is never locked out by
 * their own sign-ins. Errors use the API's standard JSON error shape (429).
 */
export function createLoginRateLimiter({ max, windowMs }: LoginRateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit: max,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new TooManyRequestsError('Too many failed login attempts. Please try again later.'));
    },
  });
}

/**
 * App-wide login limiter. Disabled under NODE_ENV=test, where the integration
 * suites log in many times; the limiter itself is unit-tested separately.
 */
export const loginRateLimiter: RequestHandler =
  env.NODE_ENV === 'test'
    ? (_req, _res, next) => next()
    : createLoginRateLimiter({
        max: env.LOGIN_RATE_LIMIT_MAX,
        windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60_000,
      });
