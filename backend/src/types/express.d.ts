import type { UserRole, UserStatus } from '@prisma/client';

/**
 * Extends Express's Request interface with application-specific properties.
 * - `user`  → attached by the `authenticate` middleware (Phase 3)
 * - `id`    → attached by the `request-id` middleware (Phase 1)
 */
declare global {
  namespace Express {
    interface Request {
      /** Authenticated user payload — set by authenticate middleware */
      user?: {
        id: number;
        name: string;
        email: string;
        role: UserRole;
        status: UserStatus;
      };
      /** UUID v4 request identifier — set by request-id middleware */
      id?: string;
    }
  }
}

export {};
