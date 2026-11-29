import type { Request, Response, NextFunction } from 'express';
import type { ZodTypeAny } from 'zod';
import { ZodError } from 'zod';
import { BadRequestError } from '../errors/app-error';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body) as Record<string, unknown>;
      if (schemas.query) req.query = schemas.query.parse(req.query) as Record<string, string>;
      if (schemas.params) req.params = schemas.params.parse(req.params) as Record<string, string>;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        next(new BadRequestError('Validation failed', details));
        return;
      }
      next(err);
    }
  };
}
