import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/app-error';
import { logger } from '../utils/logger';

/**
 * Global error-handling middleware.
 * Must be registered LAST — after all routes and other middleware.
 *
 * - Known AppError subclasses → structured JSON with the appropriate HTTP status
 * - Unknown errors            → generic 500 (implementation details never exposed)
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    logger.warn(
      { err, requestId: req.id, path: req.path, method: req.method },
      err.message,
    );

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      },
    });
    return;
  }

  // Unexpected errors — log the full stack but never expose internals
  logger.error(
    { err, requestId: req.id, path: req.path, method: req.method },
    'Unhandled error',
  );

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
