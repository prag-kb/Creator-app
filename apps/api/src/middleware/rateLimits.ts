import { rateLimit } from "express-rate-limit";
import { AppError } from "../lib/AppError.js";

function limiter() {
  return rateLimit({
    windowMs: 60_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again shortly."));
    },
  });
}

// 10 requests per minute per IP: lookup, register, login, forgot.
export const authLimiter = limiter();
// 10 requests per minute per IP: OTP verify.
export const otpVerifyLimiter = limiter();
