import type { NextFunction, Request, Response, RequestHandler } from 'express';
import type { AnyZodObject } from 'zod';

interface SchemaMap {
  body?: AnyZodObject;
  params?: AnyZodObject;
  query?: AnyZodObject;
}

export function validate(schemas: SchemaMap): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = {
      body: schemas.body ? schemas.body.parse(req.body) : req.body,
      params: schemas.params ? schemas.params.parse(req.params) : req.params,
      query: schemas.query ? schemas.query.parse(req.query) : req.query,
    };

    req.body = parsed.body;
    req.params = parsed.params;
    req.query = parsed.query;
    next();
  };
}
