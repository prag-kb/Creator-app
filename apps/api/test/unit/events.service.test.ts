import type { CalendarEvent, EventInput } from "@creatorapp/shared";
import { describe, expect, it } from "vitest";
import { EventsService, type EventsRepository } from "../../src/modules/events/events.service.js";

// This test needs no database: the service gets a fake repository that keeps events in an array.
function createFakeRepository(): EventsRepository {
  let events: (CalendarEvent & { timeSetAt: Date })[] = [];
  return {
    findEvents: async () => events.map(({ timeSetAt, ...event }) => event),
    findCalendar: async () =>
      events.map((event) => ({
        ...event,
        kind: "event" as const,
        startsAt: new Date(event.startsAt),
        endsAt: new Date(event.endsAt),
      })),
    findAvailability: async () => null,
    addEvent: async (_userId, event, now) => {
      events.push({ ...event, id: String(events.length + 1), movedFrom: null, timeSetAt: now });
    },
    updateEvent: async (_userId, id, event, now) => {
      const isFound = events.some((one) => one.id === id);
      events = events.map((one) => (one.id === id ? { ...one, ...event, movedFrom: null, timeSetAt: now } : one));
      return isFound;
    },
    deleteEvent: async (_userId, id) => {
      const count = events.length;
      events = events.filter((one) => one.id !== id);
      return events.length < count;
    },
    moveItem: async (_userId, item, slot, now) => {
      events = events.map((one) =>
        one.id === item.id
          ? {
              ...one,
              startsAt: slot.startsAt.toISOString(),
              endsAt: slot.endsAt.toISOString(),
              movedFrom: one.startsAt,
              timeSetAt: now,
            }
          : one,
      );
    },
  };
}

const NOW = new Date("2027-01-07T04:30:00.000Z"); // Thursday 10 AM in India
const MINUTE = 60_000;
const shoot: EventInput = {
  title: "Studio shoot",
  type: "shoot",
  priority: "normal",
  startsAt: "2027-01-08T09:30:00.000Z", // Friday 3 PM to 5 PM in India
  endsAt: "2027-01-08T11:30:00.000Z",
};

describe("EventsService with a fake repository", () => {
  it("adds an event, and shows a clash when a second one is added over it", async () => {
    const service = new EventsService(createFakeRepository());
    expect((await service.add("user", shoot, NOW)).clashes).toEqual([]);

    const { events, clashes } = await service.add("user", { ...shoot, title: "Dentist" }, new Date(NOW.getTime() + MINUTE));
    expect(events).toHaveLength(2);
    expect(clashes).toEqual([
      {
        id: "2",
        title: "Dentist",
        withTitle: "Studio shoot",
        freeSlot: { startsAt: "2027-01-08T12:00:00.000Z", endsAt: "2027-01-08T14:00:00.000Z" },
        movesAt: "2027-01-07T05:01:00.000Z",
      },
    ]);
  });

  it("moves the later one when 30 minutes pass without an answer", async () => {
    const service = new EventsService(createFakeRepository());
    await service.add("user", shoot, NOW);
    await service.add("user", { ...shoot, title: "Dentist" }, NOW);
    const { events, clashes } = await service.getOverview("user", new Date(NOW.getTime() + 30 * MINUTE));
    expect(clashes).toEqual([]);
    expect(events[0]).toMatchObject({ title: "Studio shoot", startsAt: shoot.startsAt, movedFrom: null });
    expect(events[1]).toMatchObject({ startsAt: "2027-01-08T12:00:00.000Z", movedFrom: shoot.startsAt });
  });

  it("raising the priority moves the other one", async () => {
    const service = new EventsService(createFakeRepository());
    await service.add("user", shoot, NOW);
    await service.add("user", { ...shoot, title: "Dentist" }, NOW);
    const { events } = await service.update("user", "2", { ...shoot, title: "Dentist", priority: "high" }, NOW);
    expect(events.find((event) => event.title === "Studio shoot")!.movedFrom).toBe(shoot.startsAt);
    expect(events.find((event) => event.title === "Dentist")!.startsAt).toBe(shoot.startsAt);
  });

  it("refuses an event that is already over, and an unknown event", async () => {
    const service = new EventsService(createFakeRepository());
    await expect(service.add("user", shoot, new Date(shoot.endsAt))).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(service.update("user", "9", shoot, NOW)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.delete("user", "9", NOW)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
