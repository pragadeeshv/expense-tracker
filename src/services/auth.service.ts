import { prisma } from '../utils/prisma';
import { comparePassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import { UnauthorizedError, NotFoundError } from '../errors/app-error';
import { toUserDTO } from '../utils/dto';
import type { UserDTO } from '../utils/dto';

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  created_at: true,
  updated_at: true,
} as const;

export async function login(email: string, password: string): Promise<{ token: string; user: UserDTO }> {
  // Find user including password_hash for comparison (never returned)
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...USER_SELECT, password_hash: true },
  });

  // AUTH-2: Generic message regardless of whether email exists
  if (!user || !(await comparePassword(password, user.password_hash))) {
    throw new UnauthorizedError('Invalid email or password');
  }

  // AUTH-3: Inactive users cannot log in
  if (user.status !== 'ACTIVE') {
    throw new UnauthorizedError('Account is inactive');
  }

  const token = signToken({ sub: user.id, role: user.role });

  // Strip password_hash before returning, then map to camelCase DTO
  const { password_hash: _, ...safeUser } = user;
  return { token, user: toUserDTO(safeUser) };
}

export async function getCurrentUser(userId: number): Promise<UserDTO> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_SELECT,
  });
  if (!user) throw new NotFoundError('User');
  return toUserDTO(user);
}
