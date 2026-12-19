import type { ErrorRequestHandler } from "express";
import multer from "multer";
import type { ApiErrorBody, ErrorCode } from "@purplemerit/shared";
import { PROFILE_MESSAGES } from "@purplemerit/shared";
import { AppError } from "../lib/AppError.js";

function send(res: Parameters<ErrorRequestHandler>[2], status: number, code: ErrorCode, message: string) {
  const body: ApiErrorBody = { error: { code, message } };
  res.status(status).json(body);
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof AppError) {
    send(res, err.status, err.code, err.message);
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      send(res, 413, "AVATAR_TOO_LARGE", PROFILE_MESSAGES.photoTooLarge);
    } else {
      send(res, 400, "VALIDATION_FAILED", "Invalid upload.");
    }
    return;
  }
  if (err instanceof SyntaxError && "type" in err && err.type === "entity.parse.failed") {
    send(res, 400, "VALIDATION_FAILED", "Invalid JSON body.");
    return;
  }
  const e = err as { type?: string; status?: unknown; statusCode?: unknown; code?: unknown } | null;
  // Safety net: a value Postgres can't read as its column type (e.g. "abc" for a UUID id) is the client's
  // mistake, not a server error. Routes validate ids first; this only catches a missed one.
  if (e?.code === "22P02") {
    send(res, 400, "VALIDATION_FAILED", "Invalid request.");
    return;
  }
  if (e?.type === "entity.too.large") {
    send(res, 413, "VALIDATION_FAILED", "Request body is too large.");
    return;
  }
  const clientStatus = typeof e?.status === "number" ? e.status : e?.statusCode;
  if (typeof clientStatus === "number" && clientStatus >= 400 && clientStatus < 500) {
    send(res, 400, "VALIDATION_FAILED", "Invalid request.");
    return;
  }
  console.error(err);
  send(res, 500, "INTERNAL", "Something went wrong.");
};
