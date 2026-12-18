import { Router } from "express";
import { siteThemeSchema } from "@purplemerit/shared";
import { now } from "../../lib/clock.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { createSiteController } from "./site.controller.js";
import { siteRepository } from "./site.repository.js";
import { createSiteService } from "./site.service.js";

const controller = createSiteController(createSiteService({ site: siteRepository, now }));

export const siteRouter = Router();

siteRouter.patch("/site", requireAuth, validate({ body: siteThemeSchema }), controller.saveTheme);
