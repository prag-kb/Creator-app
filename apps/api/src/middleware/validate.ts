import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../lib/AppError.js";

type Schemas = { body?: ZodType; query?: ZodType };

// Parsed body replaces req.body; parsed query goes to res.locals.query
// (Express 5's req.query is read-only).
export function validate(schemas: Schemas): RequestHandler {
  return (req, res, next) => {
    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        throw new AppError(400, "VALIDATION_FAILED", result.error.issues[0]?.message);
      }
      req.body = result.data;
    }
    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        throw new AppError(400, "VALIDATION_FAILED", result.error.issues[0]?.message);
      }
      res.locals.query = result.data;
    }
    next();
  };
}
