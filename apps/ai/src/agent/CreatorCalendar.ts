import type { Availability, EventInput, Priority } from "@creatorapp/shared";

export type ScheduleItem = {
  id: string;
  kind: "event" | "call" | "request"; // a request is a call the creator has not answered yet
  title: string;
  startsAt: string;
  endsAt: string;
  priority: Priority;
  // Set when this item has to move because it is at the same time as another one.
  clash: { withTitle: string; freeSlot: { startsAt: string; endsAt: string } | null } | null;
};

export type FreeTime = { date: string; start: string; end: string };

// What the agent may do with a calendar. The API passes in one that belongs to the signed-in creator,
// so no tool ever takes a user id, and the model can't reach another account.
export interface CreatorCalendar {
  getSchedule(): Promise<ScheduleItem[]>;
  addEvent(event: EventInput): Promise<void>;
  moveEvent(id: string, startsAt: string, endsAt: string): Promise<void>;
  // Free stretches of at least this many minutes, in date order.
  findFreeTimes(from: string, to: string, minutes: number): Promise<FreeTime[]>;
  getAvailability(): Promise<Availability>;
  saveAvailability(availability: Availability): Promise<void>;
}
