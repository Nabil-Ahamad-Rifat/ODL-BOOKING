import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors';
import { verifyJwt } from '../utils/jwt';

const BEARER_PREFIX = 'Bearer ';

export function auth(req: Request, _res: Response, next: NextFunction): void {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith(BEARER_PREFIX)) {
    throw new UnauthorizedError();
  }

  const token = authorization.slice(BEARER_PREFIX.length).trim();

  try {
    req.auth = verifyJwt(token);
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }

  next();
}
