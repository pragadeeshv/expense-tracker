import type { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../errors/app-error';
import { verifyToken } from '../utils/jwt';
import { prisma } from '../utils/prisma';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  // H-3: Support ?token= query param for SSE (native EventSource cannot set headers)
  const queryToken = typeof req.query['token'] === 'string' ? req.query['token'] : undefined;
  const header = req.headers.authorization;

  let rawToken: string | undefined;

  if (header?.startsWith('Bearer ')) {
    rawToken = header.slice(7);
  } else if (queryToken) {
    rawToken = queryToken;
  } else {
    return next(new UnauthorizedError('Missing or malformed authorization header'));
  }

  try {
    const payload = verifyToken(rawToken);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, role: true, status: true },
    });

    // AUTH-11: Reject deactivated users even if their JWT is still valid
    if (user.status !== 'ACTIVE') {
      return next(new UnauthorizedError('Account is inactive'));
    }

    req.user = user;
    next();
  } catch (err) {
    // Covers: expired token, invalid signature, user not found
    next(new UnauthorizedError('Invalid or expired token'));
  }
}
