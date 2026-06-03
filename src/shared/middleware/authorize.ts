import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../errors';
import type { Role } from '../constants/roles';

export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const role = req.auth?.role;
    if (!role || !allowedRoles.includes(role)) {
      throw new ForbiddenError();
    }
    next();
  };
}
