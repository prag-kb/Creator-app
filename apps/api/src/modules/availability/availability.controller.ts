import type { RequestHandler } from "express";
import type { Availability } from "@purplemerit/shared";
import type { AvailabilityService } from "./availability.service.js";

export function createAvailabilityController(service: AvailabilityService) {
  const get: RequestHandler = async (_req, res) => {
    res.json(await service.get(res.locals.userId as string));
  };
  const save: RequestHandler = async (req, res) => {
    res.json(await service.save(res.locals.userId as string, req.body as Availability));
  };
  return { get, save };
}
