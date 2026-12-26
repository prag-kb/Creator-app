import { z } from "zod";
import type { Priority } from "./bookings";

export type EventType = "shoot" | "appointment" | "blocked";

export type CalendarEvent = {
  id: string;
  title: string;
  type: EventType;
  priority: Priority;
  startsAt: string;
  endsAt: string;
  /** The start time it had before the app moved it. */
  movedFrom: string | null;
};

/** Two things at the same time. `id` is the one that has to move. */
export type Clash = {
  id: string;
  title: string;
  withTitle: string;
  /** The next free time, or null when nothing fits. */
  freeSlot: { startsAt: string; endsAt: string } | null;
  /** When the app moves it to the free slot. Null when it can't. */
  movesAt: string | null;
};

export type EventsOverview = { events: CalendarEvent[]; clashes: Clash[] };

export const EVENT_TITLE_MAX = 80;

export const eventSchema = z
  .object({
    title: z.string().trim().min(1).max(EVENT_TITLE_MAX),
    type: z.enum(["shoot", "appointment", "blocked"]),
    priority: z.enum(["low", "normal", "high"]).default("normal"),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
  })
  .refine((event) => new Date(event.endsAt) > new Date(event.startsAt), { path: ["endsAt"] });

export type EventInput = z.infer<typeof eventSchema>;

export const eventIdParamsSchema = z.object({ id: z.uuid() });
