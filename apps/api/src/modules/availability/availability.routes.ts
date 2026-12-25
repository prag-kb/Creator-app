import { Router } from "express";
import { availabilitySchema } from "@purplemerit/shared";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { findAvailability, saveAvailability } from "./availability.repository.js";
import { buildDefaultAvailability } from "./defaultAvailability.js";

export const availabilityRouter = Router();

// Before the first save, the creator sees the default hours.
availabilityRouter.get("/availability", requireAuth, async (_req, res) => {
  const saved = await findAvailability(res.locals.userId);
  res.json(saved ?? buildDefaultAvailability(new Date()));
});

availabilityRouter.put("/availability", requireAuth, validate({ body: availabilitySchema }), async (req, res) => {
  await saveAvailability(res.locals.userId, req.body);
  res.json(req.body);
});
