import { Router } from "express";
import { PROFILE_MESSAGES, profileBodySchema, userIdParamsSchema, usernameCheckQuerySchema } from "@purplemerit/shared";
import { AppError } from "../../lib/AppError.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { avatarUpload } from "../../middleware/upload.js";
import { validate } from "../../middleware/validate.js";
import { findAvatar } from "./profile.repository.js";
import { checkUsername, uploadAvatar, updateProfile } from "./profile.service.js";

export const profileRouter = Router();

profileRouter.get("/username/check", requireAuth, validate({ query: usernameCheckQuerySchema }), async (_req, res) => {
  const { u, first, last } = res.locals.query;
  res.json(await checkUsername(res.locals.userId, u, first, last));
});

profileRouter.post("/profile/avatar", requireAuth, avatarUpload, async (req, res) => {
  if (!req.file) throw new AppError(400, "VALIDATION_FAILED", PROFILE_MESSAGES.photoRequired);
  const avatarUrl = await uploadAvatar(res.locals.userId, req.file.buffer);
  res.json({ avatarUrl });
});

// The photo can be cached for a year because its URL changes with every new photo.
profileRouter.get("/avatars/:userId", validate({ params: userIdParamsSchema }), async (_req, res) => {
  const avatar = await findAvatar(res.locals.params.userId);
  if (!avatar) throw new AppError(404, "NOT_FOUND", "Not found.");

  res.set({
    "Content-Type": avatar.mime,
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cross-Origin-Resource-Policy": "same-site",
  });
  res.send(avatar.bytes);
});

profileRouter.patch("/profile", requireAuth, validate({ body: profileBodySchema }), async (req, res) => {
  await updateProfile(res.locals.userId, req.body);
  res.json({ username: req.body.username });
});
