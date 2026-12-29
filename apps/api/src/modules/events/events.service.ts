import type { Availability, CalendarEvent, EventInput, EventsOverview } from "@creatorapp/shared";
import { AppError } from "../../lib/AppError.js";
import { buildDefaultAvailability } from "../availability/defaultAvailability.js";
import { arrangeCalendar, findFreeStretches, type CalendarItem, type Slot } from "./clash.js";

// What the service needs from its storage. The real one uses PostgreSQL, and a test can pass a fake.
export type EventsRepository = {
  findEvents(userId: string, now: Date): Promise<CalendarEvent[]>;
  findCalendar(userId: string, now: Date): Promise<CalendarItem[]>;
  findAvailability(userId: string): Promise<Availability | null>;
  addEvent(userId: string, event: EventInput, now: Date): Promise<void>;
  // These two return false when this creator has no such event.
  updateEvent(userId: string, id: string, event: EventInput, now: Date): Promise<boolean>;
  deleteEvent(userId: string, id: string): Promise<boolean>;
  moveItem(userId: string, item: CalendarItem, slot: Slot, now: Date): Promise<void>;
};

export class EventsService {
  constructor(private repository: EventsRepository) {}

  async getOverview(userId: string, now = new Date()): Promise<EventsOverview> {
    const clashes = await this.arrange(userId, now);
    const events = await this.repository.findEvents(userId, now);
    return { events, clashes };
  }

  async add(userId: string, event: EventInput, now = new Date()) {
    checkNotOver(event, now);
    await this.repository.addEvent(userId, event, now);
    return this.getOverview(userId, now);
  }

  async update(userId: string, id: string, event: EventInput, now = new Date()) {
    checkNotOver(event, now);
    const isFound = await this.repository.updateEvent(userId, id, event, now);
    if (!isFound) throw new AppError(404, "NOT_FOUND");
    return this.getOverview(userId, now);
  }

  async delete(userId: string, id: string, now = new Date()) {
    const isFound = await this.repository.deleteEvent(userId, id);
    if (!isFound) throw new AppError(404, "NOT_FOUND");
    return this.getOverview(userId, now);
  }

  // Free times on these dates that are at least this long.
  async findFree(userId: string, dates: string[], minutes: number, now = new Date()): Promise<Slot[]> {
    const calendar = await this.repository.findCalendar(userId, now);
    const availability = (await this.repository.findAvailability(userId)) ?? buildDefaultAvailability(now);
    return dates.flatMap((date) => findFreeStretches(date, minutes, calendar, availability, now));
  }

  // Moves what has to move, and returns the clashes that wait for the creator.
  async arrange(userId: string, now: Date) {
    const calendar = await this.repository.findCalendar(userId, now);
    const availability = (await this.repository.findAvailability(userId)) ?? buildDefaultAvailability(now);
    const { moves, clashes } = arrangeCalendar(calendar, availability, now);

    for (const { item, slot } of moves) await this.repository.moveItem(userId, item, slot, now);

    return clashes.map(({ item, other, slot, movesAt }) => ({
      id: item.id,
      title: item.title,
      withTitle: other.title,
      freeSlot: slot && { startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() },
      movesAt: movesAt && movesAt.toISOString(),
    }));
  }
}

function checkNotOver(event: EventInput, now: Date) {
  if (new Date(event.endsAt) <= now) throw new AppError(400, "VALIDATION_FAILED", "This event is already over");
}
