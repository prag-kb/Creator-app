import { Router } from "express";
import { forgotBodySchema } from "@purplemerit/shared";
import { env } from "../../../config/env.js";
import { now } from "../../../lib/clock.js";
import { validate } from "../../../middleware/validate.js";
import { authLimiter } from "../../../middleware/rateLimits.js";
import { usersRepository } from "../../users/users.repository.js";
import { passwordResetRepository } from "./passwordReset.repository.js";
import { createPasswordResetService } from "./passwordReset.service.js";
import { createPasswordResetController } from "./passwordReset.controller.js";

const service = createPasswordResetService({
  users: usersRepository,
  resets: passwordResetRepository,
  webOrigin: env.WEB_ORIGIN,
  now,
  log: (message) => console.log(message),
});
const controller = createPasswordResetController(service);

export const passwordResetRouter = Router();
passwordResetRouter.post(
  "/auth/password/forgot",
  authLimiter,
  validate({ body: forgotBodySchema }),
  controller.forgot,
);
