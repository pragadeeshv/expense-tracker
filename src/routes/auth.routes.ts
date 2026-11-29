import { Router } from 'express';
import { loginHandler, meHandler } from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { loginSchema } from '../schemas/auth.schema';

const router = Router();

// POST /api/auth/login — public
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.post('/login', validate({ body: loginSchema }), loginHandler);

// GET /api/auth/me — requires auth
// eslint-disable-next-line @typescript-eslint/no-misused-promises
router.get('/me', authenticate, meHandler);

export default router;
