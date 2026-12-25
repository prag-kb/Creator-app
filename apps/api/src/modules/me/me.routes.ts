import { Router } from "express";
import { AppError } from "../../lib/AppError.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { avatarUrlFor } from "../profile/avatar.js";
import { findMe } from "./me.repository.js";

export const meRouter = Router();

// The signed-in user. profile and site are null until those steps are finished.
meRouter.get("/me", requireAuth, async (_req, res) => {
  const me = await findMe(res.locals.userId);
  if (!me) throw new AppError(401, "UNAUTHENTICATED");

  let profile = null;
  if (me.profileCompletedAt) {
    profile = {
      firstName: me.firstName,
      lastName: me.lastName,
      username: me.username,
      avatarUrl: me.avatarUpdatedAt ? avatarUrlFor(me.id, me.avatarUpdatedAt) : null,
    };
  }

  res.json({
    user: { id: me.id, email: me.email, phone: me.phone },
    profile,
    site: me.colorId ? { colorId: me.colorId, fontId: me.fontId } : null,
  });
});
