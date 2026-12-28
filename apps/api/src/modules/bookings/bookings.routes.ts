import { Router } from "express";
import { bookingIdParamsSchema, declineFormSchema } from "@creatorapp/shared";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import {
  acceptRequest,
  cancelCall,
  cancelUpcoming,
  confirmTime,
  declineRequest,
  getOverview,
  resetDemo,
  undoDecline,
} from "./bookings.service.js";

export const bookingsRouter = Router();

// Every action answers with the full, updated overview, so the page can show it right away.

bookingsRouter.get("/bookings", requireAuth, async (_req, res) => {
  res.json(await getOverview(res.locals.userId));
});

bookingsRouter.post("/bookings/cancel-upcoming", requireAuth, async (_req, res) => {
  await cancelUpcoming(res.locals.userId);
  res.json(await getOverview(res.locals.userId));
});

bookingsRouter.post("/bookings/reset-demo", requireAuth, async (_req, res) => {
  await resetDemo(res.locals.userId);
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

bookingsRouter.post(
  "/bookings/:id/confirm-time",
  requireAuth,
  validate({ params: bookingIdParamsSchema }),
  async (_req, res) => {
    await confirmTime(res.locals.userId, res.locals.params.id);
    res.json(await getOverview(res.locals.userId));
  },
);

bookingsRouter.post(
  "/bookings/:id/cancel",
  requireAuth,
  validate({ params: bookingIdParamsSchema }),
  async (_req, res) => {
    await cancelCall(res.locals.userId, res.locals.params.id);
    res.json(await getOverview(res.locals.userId));
  },
);
