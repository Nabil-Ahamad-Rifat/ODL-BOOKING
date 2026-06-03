import type { Request, Response, NextFunction } from 'express';
import { NotFoundError } from '../errors';

/** Catches any request that matched no route and forwards a 404 to the handler. */
export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}
