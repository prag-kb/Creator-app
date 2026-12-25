import { Router } from "express";
import { otpSendBodySchema, otpVerifyBodySchema, toDisplay, toE164 } from "@purplemerit/shared";
import { env } from "../../../config/env.js";
import { setSessionCookie } from "../../../lib/sessionCookie.js";
import { otpVerifyLimiter } from "../../../middleware/rateLimits.js";
import { validate } from "../../../middleware/validate.js";
import { sendCode, verifyCode } from "./otp.service.js";

export const otpRouter = Router();

otpRouter.post("/auth/otp/send", validate({ body: otpSendBodySchema }), async (req, res) => {
  const phone = toE164(req.body.phone);
  const code = await sendCode(phone);

  if (env.NODE_ENV === "production") {
    res.json({ target: toDisplay(phone) });
  } else {
    res.json({ target: toDisplay(phone), devCode: code });
  }
});

otpRouter.post("/auth/otp/verify", otpVerifyLimiter, validate({ body: otpVerifyBodySchema }), async (req, res) => {
  const { user, session } = await verifyCode(toE164(req.body.phone), req.body.code);
  setSessionCookie(res, session);
  res.json({ user });
});
