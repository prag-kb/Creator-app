import { Router } from "express";
import { bookingIdParamsSchema, declineFormSchema } from "@purplemerit/shared";
import { now } from "../../lib/clock.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { availabilityRepository } from "../availability/availability.repository.js";
import { bookingsRepository } from "./bookings.repository.js";
import { createBookingsController } from "./bookings.controller.js";
import { createBookingsService } from "./bookings.service.js";

const controller = createBookingsController(
  createBookingsService({ bookings: bookingsRepository, availability: availabilityRepository, now }),
);

const withId = validate({ params: bookingIdParamsSchema });

export const bookingsRouter = Router();

bookingsRouter.get("/bookings", requireAuth, controller.overview);
bookingsRouter.post("/bookings/cancel-upcoming", requireAuth, controller.cancelUpcoming);
bookingsRouter.post("/bookings/:id/accept", requireAuth, withId, controller.accept);
bookingsRouter.post(
  "/bookings/:id/decline",
  requireAuth,
  validate({ params: bookingIdParamsSchema, body: declineFormSchema }),
  controller.decline,
);
bookingsRouter.post("/bookings/:id/undo-decline", requireAuth, withId, controller.undoDecline);
