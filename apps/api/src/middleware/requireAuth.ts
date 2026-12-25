import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/AppError.js";
import { SESSION_COOKIE, clearSessionCookie } from "../lib/sessionCookie.js";
import { findSessionUserId } from "../modules/auth/session/session.service.js";

// Lets only signed-in users through, and saves their id in res.locals.userId.
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies[SESSION_COOKIE];
  const userId = token ? await findSessionUserId(token) : null;
  if (!userId) {
    clearSessionCookie(res); // an expired cookie is no use to the browser
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");
  }

  res.locals.userId = userId;
  next();
}
