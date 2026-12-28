import type { NextFunction, Request, Response } from "express";
import { ModelUnavailableError } from "@creatorapp/ai";
import { PROFILE_MESSAGES } from "@creatorapp/shared";
import { AppError } from "../lib/AppError.js";

// Every error ends up here and becomes { error: { code, message } }.
// Express knows this is the error handler because it has four parameters.
export function errorHandler(err: any, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);

  // Errors we throw ourselves.
  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message);
  }

  // The AI model is off, too slow or out of free requests.
  if (err instanceof ModelUnavailableError) {
    console.error(err.message);
    return sendError(res, 503, "AI_UNAVAILABLE", "The assistant can't answer right now. Please try again later.");
  }

  // The uploaded photo is too big.
  if (err?.code === "LIMIT_FILE_SIZE") {
    return sendError(res, 413, "AVATAR_TOO_LARGE", PROFILE_MESSAGES.photoTooLarge);
  }

  // The JSON body is too big.
  if (err?.type === "entity.too.large") {
    return sendError(res, 413, "VALIDATION_FAILED", "Request body is too large.");
  }

  // Other bad requests: broken JSON, a wrong upload, or an id that PostgreSQL can't read (22P02).
  const status = err?.status ?? err?.statusCode;
  if (err?.name === "MulterError" || err?.code === "22P02" || (status >= 400 && status < 500)) {
    return sendError(res, 400, "VALIDATION_FAILED", "Invalid request.");
  }

  // Anything else is a bug on our side.
  console.error(err);
  sendError(res, 500, "INTERNAL", "Something went wrong.");
}

function sendError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } });
}
