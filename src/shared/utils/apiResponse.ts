import type { Response } from 'express';

/**
 * Consistent success envelope: { success: true, data }.
 * Error envelopes are produced centrally in the error handler.
 */
export function ok<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ success: true, data });
}

export function created<T>(res: Response, data: T): Response {
  return ok(res, data, 201);
}
