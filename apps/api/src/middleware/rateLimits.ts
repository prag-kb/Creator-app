import { rateLimit } from "express-rate-limit";
import { AppError } from "../lib/AppError.js";

// At most 10 requests a minute from one visitor.
function createLimiter() {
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

export const authLimiter = createLimiter();
export const otpVerifyLimiter = createLimiter();
export const aiLimiter = createLimiter();
