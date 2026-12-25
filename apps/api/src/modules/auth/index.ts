import { Router } from "express";
import { emailRouter } from "./email/email.routes.js";
// Phone codes and forgot password are off for now. Uncomment these four lines to bring them back.
// import { otpRouter } from "./otp/otp.routes.js";
// import { passwordResetRouter } from "./password-reset/passwordReset.routes.js";

export const authRouter = Router();

authRouter.use(emailRouter);
// authRouter.use(otpRouter);
// authRouter.use(passwordResetRouter);
