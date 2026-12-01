import type { UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { NotFoundError } from '../errors/app-error';
import { buildPaginationMeta, calculateOffset } from '../utils/pagination';
import type { PaginationMeta } from '../utils/pagination';
import type { UpdateUserInput, UserListQuery } from '../schemas/user.schema';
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

// Keep internal record type for Prisma results
interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date;
  updated_at: Date;
}

export interface UserListResult {
  users: UserDTO[];
  meta: PaginationMeta;
}

export async function list(query: UserListQuery): Promise<UserListResult> {
  const { page, pageSize, search, role, status } = query;
  const skip = calculateOffset(page, pageSize);

  const where = {
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
  };

  const [users, totalCount] = await Promise.all([
    prisma.user.findMany({
      where,
      select: USER_SELECT,
      skip,
      take: pageSize,
      orderBy: { created_at: 'desc' },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users: (users as UserRecord[]).map(toUserDTO),
    meta: buildPaginationMeta(page, pageSize, totalCount),
  };
}

export async function getById(id: number): Promise<UserDTO> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: USER_SELECT,
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  return toUserDTO(user as UserRecord);
}

export async function update(id: number, data: UpdateUserInput): Promise<UserDTO> {
  const existing = await prisma.user.findUnique({ where: { id } });

  if (!existing) {
    throw new NotFoundError('User');
  }

  // Strip any attempt to change email or password (USR-6, security)
  const { name, role, status } = data;
  const updateData: { name?: string; role?: UserRole; status?: UserStatus } = {};
  if (name !== undefined) updateData.name = name;
  if (role !== undefined) updateData.role = role as UserRole;
  if (status !== undefined) updateData.status = status as UserStatus;

  const updatedUser = await prisma.user.update({
    where: { id },
    data: updateData,
    select: USER_SELECT,
  });

  return toUserDTO(updatedUser as UserRecord);
}
