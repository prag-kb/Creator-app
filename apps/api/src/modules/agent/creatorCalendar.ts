import { ToolError, type CreatorCalendar, type ScheduleItem } from "@creatorapp/ai";
import type { CalendarEvent, UpcomingCall } from "@creatorapp/shared";
import { AppError } from "../../lib/AppError.js";
import { istDateString, istTimeString } from "../../lib/istTime.js";
import { findAvailability, saveAvailability } from "../availability/availability.repository.js";
import { buildDefaultAvailability } from "../availability/defaultAvailability.js";
import { getOverview } from "../bookings/bookings.service.js";
import { eventsService } from "../events/index.js";
import { recordChange } from "./undo.service.js";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// The calendar of one creator, for the agent's tools. The user id comes from the session, never from the model.
// Every change is recorded under the request id, so one Undo reverses the whole request.
export function createCreatorCalendar(userId: string, requestId: string): CreatorCalendar {
  return {
    async getSchedule() {
      const { requests, upcoming } = await getOverview(userId);
      const { events, clashes } = await eventsService.getOverview(userId);

      const items: Omit<ScheduleItem, "clash">[] = [
        ...events.map(({ id, title, startsAt, endsAt, priority }) => ({
          id, kind: "event" as const, title, startsAt, endsAt, priority,
        })),
        ...upcoming.map((call) => ({ ...callTimes(call), kind: "call" as const, title: `Call with ${call.person.name}` })),
        ...requests.map((call) => ({ ...callTimes(call), kind: "request" as const, title: `Request from ${call.person.name}` })),
      ];
      return items
        .map((item) => ({ ...item, clash: clashes.find((clash) => clash.id === item.id) ?? null }))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    },

    async addEvent(event) {
      await explainErrors(() => recordChange(userId, requestId, () => eventsService.add(userId, event)));
    },

    async moveEvent(id, startsAt, endsAt) {
      const { events } = await eventsService.getOverview(userId);
      const event = events.find((one: CalendarEvent) => one.id === id);
      if (!event) throw new ToolError("This event is gone");
      await explainErrors(() =>
        recordChange(userId, requestId, () => eventsService.update(userId, id, { ...event, startsAt, endsAt })),
      );
    },

    async findFreeTimes(from, to, minutes) {
      const dates: string[] = [];
      for (let at = Date.parse(from); at <= Date.parse(to); at += DAY_MS) dates.push(new Date(at).toISOString().slice(0, 10));
      const slots = await eventsService.findFree(userId, dates, minutes);
      return slots.map(({ startsAt, endsAt }) => ({
        date: istDateString(startsAt),
        start: istTimeString(startsAt),
        end: istTimeString(endsAt),
      }));
    },

    async getAvailability() {
      return (await findAvailability(userId)) ?? buildDefaultAvailability(new Date());
    },

    async saveAvailability(availability) {
      await recordChange(userId, requestId, () => saveAvailability(userId, availability));
    },
  };
}

function callTimes({ id, startsAt, durationMin, priority }: UpcomingCall) {
  const endsAt = new Date(Date.parse(startsAt) + durationMin * MINUTE_MS).toISOString();
  return { id, startsAt, endsAt, priority };
}

// The model can correct a refused change, such as an event in the past. Anything else is a real error.
async function explainErrors(change: () => Promise<unknown>) {
  try {
    await change();
  } catch (err) {
    if (err instanceof AppError) throw new ToolError(err.message);
    throw err;
  }
}
