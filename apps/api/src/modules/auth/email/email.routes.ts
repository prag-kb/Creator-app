import { Router } from "express";
import { loginBodySchema, lookupBodySchema, registerBodySchema } from "@purplemerit/shared";
import { SESSION_COOKIE, clearSessionCookie, setSessionCookie } from "../../../lib/sessionCookie.js";
import { authLimiter } from "../../../middleware/rateLimits.js";
import { validate } from "../../../middleware/validate.js";
import { endSession } from "../session/session.service.js";
import { login, lookup, register } from "./email.service.js";

export const emailRouter = Router();

// Does this email already have an account?
emailRouter.post("/auth/lookup", authLimiter, validate({ body: lookupBodySchema }), async (req, res) => {
  res.json(await lookup(req.body.email));
});

emailRouter.post("/auth/register", authLimiter, validate({ body: registerBodySchema }), async (req, res) => {
  const { user, session } = await register(req.body.email, req.body.password);
  setSessionCookie(res, session);
  res.status(201).json({ user });
});

emailRouter.post("/auth/login", authLimiter, validate({ body: loginBodySchema }), async (req, res) => {
  const { user, session } = await login(req.body.email, req.body.password);
  setSessionCookie(res, session);
  res.json({ user });
});

emailRouter.post("/auth/logout", async (req, res) => {
  const token = req.cookies[SESSION_COOKIE];
  if (token) await endSession(token);
  clearSessionCookie(res);
  res.status(204).end();
});
