import { Router } from "express";
import { siteThemeSchema } from "@creatorapp/shared";
import { now } from "../../lib/clock.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { saveTheme } from "./site.repository.js";

export const siteRouter = Router();

siteRouter.patch("/site", requireAuth, validate({ body: siteThemeSchema }), async (req, res) => {
  await saveTheme(res.locals.userId, req.body);
  res.json(req.body);
});
