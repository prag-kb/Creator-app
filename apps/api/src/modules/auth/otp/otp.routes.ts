import { otpSendBodySchema, otpVerifyBodySchema } from "@purplemerit/shared";
import { Router } from "express";
import { otpSendBodySchema, otpVerifyBodySchema, toDisplay, toE164 } from "@creatorapp/shared";
import { env } from "../../../config/env.js";
import { now } from "../../../lib/clock.js";
import { otpVerifyLimiter } from "../../../middleware/rateLimits.js";
import { validate } from "../../../middleware/validate.js";
import { createOtpController } from "./otp.controller.js";
import { otpRepository } from "./otp.repository.js";
import { createOtpService } from "./otp.service.js";
import { sessionService } from "../session/session.service.js";
import { usersRepository } from "../../users/users.repository.js";

const otpService = createOtpService({
  otp: otpRepository,
  users: usersRepository,
  sessions: sessionService,
  secret: env.OTP_SECRET,
  demoCode: env.OTP_DEMO_CODE,
  demoPhone: env.OTP_DEMO_PHONE,
  now,
  log: (msg) => console.log(msg),
});
const controller = createOtpController(otpService);

export const otpRouter = Router();

otpRouter.post("/auth/otp/send", validate({ body: otpSendBodySchema }), controller.send);
otpRouter.post(
  "/auth/otp/verify",
  otpVerifyLimiter,
  validate({ body: otpVerifyBodySchema }),
  controller.verify,
);
