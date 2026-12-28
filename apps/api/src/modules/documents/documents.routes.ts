import { Router } from "express";
import { questionSchema, type DocumentAnswer } from "@creatorapp/shared";
import { aiLimiter } from "../../middleware/rateLimits.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { validate } from "../../middleware/validate.js";
import { documentChatbot } from "./index.js";

export const documentsRouter = Router();

documentsRouter.post(
  "/documents/ask",
  requireAuth,
  aiLimiter,
  validate({ body: questionSchema }),
  async (req, res) => {
    const answer: DocumentAnswer = await documentChatbot.ask(req.body.question, req.body.previousQuestion);
    res.json(answer);
  },
);
