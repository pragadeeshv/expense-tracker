/**
 * Extends Express's Request interface with application-specific properties.
 * - `user`  → attached by the `authenticate` middleware (Phase 3)
 * - `id`    → attached by the `request-id` middleware (Phase 1)
 *
 * NOTE: UserRole and UserStatus will be tightened to Prisma enums in Phase 3
 * once @prisma/client is installed.
 */
declare global {
  namespace Express {
    interface Request {
      /** Authenticated user payload — set by authenticate middleware */
      user?: {
        id: number;
        name: string;
        email: string;
        role: 'USER' | 'ADMIN';
        status: 'ACTIVE' | 'INACTIVE';
      };
      /** UUID v4 request identifier — set by request-id middleware */
      id?: string;
    }
  }
}

export {};
