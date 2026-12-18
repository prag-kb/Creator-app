import type { RequestHandler } from "express";
import { SESSION_COOKIE, clearSessionCookie, setSessionCookie } from "../../../lib/sessionCookie.js";
import type { AuthService } from "./email.service.js";
import type { SessionService } from "../session/session.service.js";

export function createEmailController(deps: { auth: AuthService; sessions: SessionService }) {
  const lookup: RequestHandler = async (req, res) => {
    res.status(200).json(await deps.auth.lookup(req.body.email));
  };

  const register: RequestHandler = async (req, res) => {
    const { user, session } = await deps.auth.register(req.body);
    setSessionCookie(res, session.token, session.expiresAt);
    res.status(201).json({ user });
  };

  const login: RequestHandler = async (req, res) => {
    const { user, session } = await deps.auth.login(req.body);
    setSessionCookie(res, session.token, session.expiresAt);
    res.status(200).json({ user });
  };

  const logout: RequestHandler = async (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === "string" && token) await deps.sessions.end(token);
    clearSessionCookie(res);
    res.status(204).end();
  };

  return { lookup, register, login, logout };
}
