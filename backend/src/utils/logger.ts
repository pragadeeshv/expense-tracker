import pino from 'pino';
import { env } from '../config/env';

const transport =
  env.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined;

export const logger = pino({
  level: env.LOG_LEVEL,
  transport,
  redact: {
    paths: ['req.headers.authorization', '*.password', '*.password_hash', '*.passwordHash'],
    censor: '[REDACTED]',
  },
});

/**
 * Creates a child logger pre-bound with request context.
 * Use inside request handlers to automatically correlate logs by request ID.
 */
export function createRequestLogger(requestId: string): pino.Logger {
  return logger.child({ requestId });
}
