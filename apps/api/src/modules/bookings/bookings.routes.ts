import { Router } from "express";
import { bookingIdParamsSchema, declineFormSchema } from "@creatorapp/shared";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { availabilityRepository } from "../availability/availability.repository.js";
import { bookingsRepository } from "./bookings.repository.js";
import { createBookingsController } from "./bookings.controller.js";
import { createBookingsService } from "./bookings.service.js";
import { now } from "../../lib/clock.js";

const controller = createBookingsController(
  createBookingsService({ bookings: bookingsRepository, availability: availabilityRepository, now }),
);

const withId = validate({ params: bookingIdParamsSchema });

export const bookingsRouter = Router();

// Every action answers with the full, updated overview, so the page can show it right away.

bookingsRouter.get("/bookings", requireAuth, async (_req, res) => {
  res.json(await getOverview(res.locals.userId));
});

bookingsRouter.post("/bookings/cancel-upcoming", requireAuth, async (_req, res) => {
  await cancelUpcoming(res.locals.userId);
  res.json(await getOverview(res.locals.userId));
});

bookingsRouter.post(
  "/bookings/:id/accept",
  requireAuth,
  validate({ params: bookingIdParamsSchema }),
  async (_req, res) => {
    await acceptRequest(res.locals.userId, res.locals.params.id);
    res.json(await getOverview(res.locals.userId));
  },
);

bookingsRouter.post(
  "/bookings/:id/decline",
  requireAuth,
  validate({ params: bookingIdParamsSchema, body: declineFormSchema }),
  async (req, res) => {
    await declineRequest(res.locals.userId, res.locals.params.id, req.body);
    res.json(await getOverview(res.locals.userId));
  },
);

bookingsRouter.post(
  "/bookings/:id/undo-decline",
  requireAuth,
  validate({ params: bookingIdParamsSchema }),
  async (_req, res) => {
    await undoDecline(res.locals.userId, res.locals.params.id);
    res.json(await getOverview(res.locals.userId));
  },
);
