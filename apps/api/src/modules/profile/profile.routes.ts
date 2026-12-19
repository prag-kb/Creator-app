import { Router } from "express";
import { profileBodySchema, userIdParamsSchema, usernameCheckQuerySchema } from "@purplemerit/shared";
import { now } from "../../lib/clock.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { avatarUpload } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { createProfileController } from "./profile.controller.js";
import { profileRepository } from "./profile.repository.js";
import { createProfileService } from "./profile.service.js";

const controller = createProfileController(createProfileService({ profile: profileRepository, now }));

export const profileRouter = Router();

profileRouter.get("/username/check", requireAuth, validate({ query: usernameCheckQuerySchema }), controller.checkUsername);
profileRouter.post("/profile/avatar", requireAuth, avatarUpload, controller.uploadAvatar);
profileRouter.get("/avatars/:userId", validate({ params: userIdParamsSchema }), controller.serveAvatar);
profileRouter.patch("/profile", requireAuth, validate({ body: profileBodySchema }), controller.saveProfile);
