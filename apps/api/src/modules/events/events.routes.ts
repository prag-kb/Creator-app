import { Router } from "express";
import { eventIdParamsSchema, eventSchema } from "@creatorapp/shared";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { eventsService } from "./index.js";

export const eventsRouter = Router();

// Every action answers with all events and clashes, so the page can show them right away.

eventsRouter.get("/events", requireAuth, async (_req, res) => {
  res.json(await eventsService.getOverview(res.locals.userId));
});

eventsRouter.post("/events", requireAuth, validate({ body: eventSchema }), async (req, res) => {
  res.status(201).json(await eventsService.add(res.locals.userId, req.body));
});

eventsRouter.put(
  "/events/:id",
  requireAuth,
  validate({ params: eventIdParamsSchema, body: eventSchema }),
  async (req, res) => {
    res.json(await eventsService.update(res.locals.userId, res.locals.params.id, req.body));
  },
);

eventsRouter.delete("/events/:id", requireAuth, validate({ params: eventIdParamsSchema }), async (_req, res) => {
  res.json(await eventsService.delete(res.locals.userId, res.locals.params.id));
});
