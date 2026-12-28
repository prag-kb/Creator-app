import { Router } from "express";
import { agentRequestIdParamsSchema } from "@creatorapp/shared";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { undoRequest } from "./undo.service.js";

export const agentRouter = Router();

agentRouter.post(
  "/agent/requests/:id/undo",
  requireAuth,
  validate({ params: agentRequestIdParamsSchema }),
  async (_req, res) => {
    res.json(await undoRequest(res.locals.userId, res.locals.params.id));
  },
);
