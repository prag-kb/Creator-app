import { Router } from "express";
import { availabilitySchema } from "@creatorapp/shared";
import { availabilitySchema } from "@purplemerit/shared";
import { now } from "../../lib/clock.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { availabilityRepository } from "./availability.repository.js";
import { createAvailabilityController } from "./availability.controller.js";
import { createAvailabilityService } from "./availability.service.js";

const controller = createAvailabilityController(
  createAvailabilityService({ availability: availabilityRepository, now }),
);

export const availabilityRouter = Router();

availabilityRouter.get("/availability", requireAuth, controller.get);
availabilityRouter.put("/availability", requireAuth, validate({ body: availabilitySchema }), controller.save);
