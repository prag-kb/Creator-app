import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../lib/AppError.js";

type Schemas = { body?: ZodType; query?: ZodType; params?: ZodType };

// Checks the request before the route runs.
// The checked values are in req.body, res.locals.query and res.locals.params.
export function validate(schemas: Schemas) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (schemas.body) req.body = check(schemas.body, req.body ?? {});
    if (schemas.query) res.locals.query = check(schemas.query, req.query);
    if (schemas.params) res.locals.params = check(schemas.params, req.params);
    next();
  };
}

function check(schema: ZodType, value: unknown): any {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(400, "VALIDATION_FAILED", result.error.issues[0]?.message);
  }
  return result.data;
}
