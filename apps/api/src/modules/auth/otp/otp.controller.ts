import { toDisplay, toE164 } from "@purplemerit/shared";
import type { RequestHandler } from "express";
import { env } from "../../../config/env.js";
import { setSessionCookie } from "../../../lib/sessionCookie.js";
import type { OtpService } from "./otp.service.js";

export function createOtpController(service: OtpService): {
  send: RequestHandler;
  verify: RequestHandler;
} {
  return {
    async send(req, res) {
      const phone = toE164(req.body.phone);
      const { code } = await service.send(phone);
      res.json({
        target: toDisplay(phone),
        ...(env.NODE_ENV !== "production" ? { devCode: code } : {}),
      });
    },
    async verify(req, res) {
      const { user, session } = await service.verify(toE164(req.body.phone), req.body.code);
      setSessionCookie(res, session.token, session.expiresAt);
      res.json({ user });
    },
  };
}
