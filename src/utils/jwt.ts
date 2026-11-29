import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface AppJwtPayload {
  sub: number;
  role: string;
  iat?: number;
  exp?: number;
}

export function signToken(payload: Omit<AppJwtPayload, 'iat' | 'exp'>): string {
  const options: SignOptions = { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] };
  return jwt.sign(payload as object, env.JWT_SECRET, options);
}

export function verifyToken(token: string): AppJwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as unknown as AppJwtPayload;
}
