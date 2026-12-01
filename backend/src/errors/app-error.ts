/**
 * Base application error class.
 * All domain errors extend this so the global error handler can distinguish
 * them from unexpected runtime errors.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    // Restore prototype chain for `instanceof` checks after TypeScript transpilation
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** 400 — Validation failure, malformed input, missing required fields */
export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

/** 401 — Missing, invalid, or expired authentication token / bad credentials */
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** 403 — Authenticated but lacks required permission, ownership, or self-action prevention */
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(403, 'FORBIDDEN', message);
  }
}

/** 404 — Requested resource does not exist */
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(404, 'NOT_FOUND', `${resource} not found`);
  }
}

/** 409 — Invalid status transition, editing a non-DRAFT expense, duplicate constraint */
export class ConflictError extends AppError {
  constructor(message = 'Conflict') {
    super(409, 'CONFLICT', message);
  }
}

/** 429 — Too many requests (e.g. repeated failed logins) */
export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests, please try again later') {
    super(429, 'TOO_MANY_REQUESTS', message);
  }
}

/** 500 — Unexpected server-side error (should rarely be thrown directly) */
export class InternalServerError extends AppError {
  constructor(message = 'An unexpected error occurred') {
    super(500, 'INTERNAL_SERVER_ERROR', message);
  }
}
