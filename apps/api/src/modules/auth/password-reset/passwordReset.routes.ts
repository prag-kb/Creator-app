import { Router } from "express";
import { forgotBodySchema } from "@creatorapp/shared";
import { env } from "../../../config/env.js";
import { now } from "../../../lib/clock.js";
import { validate } from "../../../middleware/validate.js";
import { authLimiter } from "../../../middleware/rateLimits.js";
import { validate } from "../../../middleware/validate.js";
import { requestReset } from "./passwordReset.service.js";

export const passwordResetRouter = Router();

// The answer is the same for unknown emails, so nobody can use it to find out who has an account.
passwordResetRouter.post("/auth/password/forgot", authLimiter, validate({ body: forgotBodySchema }), async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  await requestReset(email);
  res.json({ email });
});
