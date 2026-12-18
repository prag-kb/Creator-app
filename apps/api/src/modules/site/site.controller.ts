import type { RequestHandler } from "express";
import type { SiteTheme } from "@purplemerit/shared";
import type { SiteService } from "./site.service.js";

export function createSiteController(service: SiteService) {
  const saveTheme: RequestHandler = async (req, res) => {
    const saved = await service.saveTheme(res.locals.userId as string, req.body as SiteTheme);
    res.status(200).json(saved);
  };
  return { saveTheme };
}
