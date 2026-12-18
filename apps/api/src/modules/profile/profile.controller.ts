import type { RequestHandler } from "express";
import { PROFILE_MESSAGES, type ProfileFields } from "@purplemerit/shared";
import { AppError } from "../../lib/AppError.js";
import type { ProfileService } from "./profile.service.js";

export function createProfileController(service: ProfileService) {
  const checkUsername: RequestHandler = async (_req, res) => {
    const { u, first, last } = res.locals.query as { u: string; first: string; last: string };
    res.json(await service.checkUsername(res.locals.userId as string, u, { first, last }));
  };

  const uploadAvatar: RequestHandler = async (req, res) => {
    if (!req.file) throw new AppError(400, "VALIDATION_FAILED", PROFILE_MESSAGES.photoRequired);
    res.json(await service.saveAvatar(res.locals.userId as string, { buffer: req.file.buffer, size: req.file.size }));
  };

  const serveAvatar: RequestHandler = async (req, res) => {
    const avatar = await service.getAvatar(String(req.params.userId));
    if (!avatar) throw new AppError(404, "NOT_FOUND", "Not found.");
    res.set({
      "Content-Type": avatar.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Cross-Origin-Resource-Policy": "same-site",
    });
    res.send(avatar.bytes);
  };

  const saveProfile: RequestHandler = async (req, res) => {
    res.json(await service.saveProfile(res.locals.userId as string, req.body as ProfileFields));
  };

  return { checkUsername, uploadAvatar, serveAvatar, saveProfile };
}
