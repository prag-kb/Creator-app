import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { createMeController } from "./me.controller.js";
import { meRepository } from "./me.repository.js";
import { createMeService } from "./me.service.js";

const controller = createMeController({ me: createMeService({ me: meRepository }) });

export const meRouter = Router();

meRouter.get("/me", requireAuth, controller.getMe);
