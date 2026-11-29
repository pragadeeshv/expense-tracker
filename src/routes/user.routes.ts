import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { listUsers, getUserById, updateUser } from '../controllers/user.controller';
import { updateUserSchema, userListQuerySchema, userIdParamSchema } from '../schemas/user.schema';

const router = Router();

// All user routes require ADMIN role
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/', authenticate, authorize(UserRole.ADMIN), validate({ query: userListQuerySchema }), listUsers);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/:id', authenticate, authorize(UserRole.ADMIN), validate({ params: userIdParamSchema }), getUserById);
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.patch('/:id', authenticate, authorize(UserRole.ADMIN), validate({ params: userIdParamSchema, body: updateUserSchema }), updateUser);

export default router;
