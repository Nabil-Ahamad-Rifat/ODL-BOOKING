import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps an async controller so any thrown/rejected error is forwarded to the
 * central error handler via next(), eliminating per-controller try/catch.
 */
export function asyncHandler(fn: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
