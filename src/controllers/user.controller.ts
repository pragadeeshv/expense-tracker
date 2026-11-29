import type { Request, Response, NextFunction } from 'express';
import * as userService from '../services/user.service';
import type { UserListQuery, UpdateUserInput } from '../schemas/user.schema';

export async function listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query as unknown as UserListQuery;
    const { users, meta } = await userService.list(query);
    res.status(200).json({ success: true, data: users, meta });
  } catch (err) {
    next(err);
  }
}

export async function getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = req.params['id'] as unknown as number;
    const user = await userService.getById(id);
    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = req.params['id'] as unknown as number;
    const data = req.body as UpdateUserInput;
    const user = await userService.update(id, data);
    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}
