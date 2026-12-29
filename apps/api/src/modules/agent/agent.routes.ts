import { Router } from "express";
import { agentMessageSchema, agentRequestIdParamsSchema } from "@creatorapp/shared";
import { aiLimiter } from "../../middleware/rateLimits.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { askAgent } from "./agent.service.js";
import { undoRequest } from "./undo.service.js";

export const agentRouter = Router();

agentRouter.post(
  "/agent/requests",
  requireAuth,
  aiLimiter,
  validate({ body: agentMessageSchema }),
  async (req, res) => {
    res.json(await askAgent(res.locals.userId, req.body));
  },
);

agentRouter.post(
  "/agent/requests/:id/undo",
  requireAuth,
  validate({ params: agentRequestIdParamsSchema }),
  async (_req, res) => {
    res.json(await undoRequest(res.locals.userId, res.locals.params.id));
  },
);
