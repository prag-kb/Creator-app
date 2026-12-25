import { Router } from "express";
import { loginBodySchema, lookupBodySchema, registerBodySchema } from "@creatorapp/shared";
import { SESSION_COOKIE, clearSessionCookie, setSessionCookie } from "../../../lib/sessionCookie.js";
import { authLimiter } from "../../../middleware/rateLimits.js";
import { createAuthService } from "./email.service.js";
import { createEmailController } from "./email.controller.js";
import { sessionService } from "../session/session.service.js";
import { usersRepository } from "../../users/users.repository.js";

const auth = createAuthService({ users: usersRepository, sessions: sessionService });
const controller = createEmailController({ auth, sessions: sessionService });

export const emailRouter = Router();

emailRouter.post("/auth/lookup", authLimiter, validate({ body: lookupBodySchema }), controller.lookup);
emailRouter.post("/auth/register", authLimiter, validate({ body: registerBodySchema }), controller.register);
emailRouter.post("/auth/login", authLimiter, validate({ body: loginBodySchema }), controller.login);
emailRouter.post("/auth/logout", controller.logout);
