import type { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

/**
 * Request ID middleware.
 *
 * Reads an incoming `X-Request-Id` header if present (useful when a reverse
 * proxy or API gateway injects one), otherwise generates a new UUID v4.
 * The ID is:
 *   - Stored on `req.id` for downstream use in service/controller logging
 *   - Written to the `X-Request-Id` response header so clients can correlate
 */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.headers['x-request-id'];
  const id =
    typeof incomingId === 'string' && incomingId.length > 0 ? incomingId : uuidv4();

  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
}
