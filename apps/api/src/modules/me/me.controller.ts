import type { RequestHandler } from "express";
import type { MeService } from "./me.service.js";

export function createMeController(deps: { me: MeService }) {
  const getMe: RequestHandler = async (_req, res) => {
    res.status(200).json(await deps.me.getMe(res.locals.userId));
  };
  return { getMe };
}
