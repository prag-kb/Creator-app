import type { RequestHandler } from "express";
import type { DeclineInput } from "@purplemerit/shared";
import type { BookingsService } from "./bookings.service.js";

export function createBookingsController(service: BookingsService) {
  const userId = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;
  const bookingId = (res: Parameters<RequestHandler>[1]) => (res.locals.params as { id: string }).id;

  const overview: RequestHandler = async (_req, res) => {
    res.json(await service.overview(userId(res)));
  };
  const accept: RequestHandler = async (_req, res) => {
    res.json(await service.accept(userId(res), bookingId(res)));
  };
  const decline: RequestHandler = async (req, res) => {
    res.json(await service.decline(userId(res), bookingId(res), req.body as DeclineInput));
  };
  const undoDecline: RequestHandler = async (_req, res) => {
    res.json(await service.undoDecline(userId(res), bookingId(res)));
  };
  const cancelUpcoming: RequestHandler = async (_req, res) => {
    res.json(await service.cancelUpcoming(userId(res)));
  };
  return { overview, accept, decline, undoDecline, cancelUpcoming };
}
