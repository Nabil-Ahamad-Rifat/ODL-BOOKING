import type { NextFunction, Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../errors';
import { logger } from '../utils/logger';
import { config } from '../../config/env';

interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

/**
 * Centralized error handler (mounted last). Translates known error shapes into
 * the standard error envelope and hides internals for unexpected errors.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  let status = 500;
  let body: ErrorBody = { code: 'INTERNAL_ERROR', message: 'Something went wrong' };

  if (err instanceof AppError) {
    status = err.statusCode;
    body = { code: err.code, message: err.message, details: err.details };
  } else if (err instanceof ZodError) {
    status = 422;
    body = {
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    };
  } else if (isDuplicateKeyError(err)) {
    status = 409;
    body = { code: 'CONFLICT', message: 'Duplicate value violates a unique constraint' };
  } else if (err instanceof MongooseError.ValidationError) {
    status = 422;
    body = { code: 'VALIDATION_ERROR', message: err.message };
  } else if (err instanceof MongooseError.CastError) {
    status = 422;
    body = { code: 'VALIDATION_ERROR', message: `Invalid value for "${err.path}"` };
  }

  if (status >= 500) {
    logger.error({ err }, 'Unhandled error');
  }

  if (body.details === undefined) delete body.details;
  if (!config.isProd && status >= 500 && err instanceof Error && err.stack) {
    (body as ErrorBody & { stack?: string }).stack = err.stack;
  }

  res.status(status).json({ success: false, error: body });
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}
