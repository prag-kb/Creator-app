import type { RequestHandler } from "express";
import { AppError } from "../lib/AppError.js";
import { SESSION_COOKIE } from "../lib/sessionCookie.js";
import { sessionService } from "../modules/auth/session/session.service.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  const userId = typeof token === "string" && token ? await sessionService.resolve(token) : null;
  if (!userId) {
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");
  }
  res.locals.userId = userId;
  next();
};
