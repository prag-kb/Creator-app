import type { Availability, EventInput } from "@creatorapp/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { CalendarToolbox } from "../src/agent/CalendarToolbox.js";
import type { CreatorCalendar, FreeTime, ScheduleItem } from "../src/agent/CreatorCalendar.js";

const NOW = new Date("2027-01-07T04:30:00.000Z"); // Thursday 7 January, 10 AM in India

const call: ScheduleItem = {
  id: "real-call-id",
  kind: "call",
  title: "Call with Meera Iyer",
  startsAt: "2027-01-08T06:30:00.000Z", // Friday noon in India
  endsAt: "2027-01-08T07:00:00.000Z",
  priority: "normal",
  clash: null,
};

class FakeCalendar implements CreatorCalendar {
  items: ScheduleItem[] = [call];
  free: FreeTime[] = [];
  availability: Availability = {
    timeZone: "Asia/Kolkata",
    weekly: { 0: [{ start: "10:00", end: "12:00" }], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
    unavailable: [{ id: "trip", from: "2027-01-16", to: "2027-01-16", note: "Travelling" }],
    rules: { breakMin: 15, noticeHours: 24, bookAheadDays: 30 },
  };

  getSchedule = async () => this.items;
  getAvailability = async () => this.availability;
  findFreeTimes = async () => this.free;
  async addEvent({ title, startsAt, endsAt, priority }: EventInput) {
    const id = `real-event-id-${this.items.length}`;
    this.items = [...this.items, { id, kind: "event", title, startsAt, endsAt, priority, clash: null }];
  }
  async moveEvent(id: string, startsAt: string, endsAt: string) {
    this.items = this.items.map((item) => (item.id === id ? { ...item, startsAt, endsAt } : item));
  }
  async saveAvailability(availability: Availability) {
    this.availability = availability;
  }
}

let calendar: FakeCalendar;
let toolbox: CalendarToolbox;

beforeEach(() => {
  calendar = new FakeCalendar();
  toolbox = new CalendarToolbox(calendar, NOW);
});

const shoot = { title: "Studio shoot", type: "shoot", date: "2027-01-08", start: "15:00", end: "17:00" };

describe("CalendarToolbox", () => {
  it("adds an event at the India time, with normal priority, and never shows a real id", async () => {
    const result = await toolbox.run("create_event", shoot);
    expect(result).toEqual({
      saved: [{ name: "event-1", title: "Studio shoot", when: "friday 2027-01-08, 3:00 PM to 5:00 PM" }],
      moved: [],
      clashes: [],
    });
    expect(calendar.items[1]).toMatchObject({ startsAt: "2027-01-08T09:30:00.000Z", priority: "normal" });

    const schedule = await toolbox.run("list_schedule", { period: "2027-01-08 to 2027-01-08" });
    expect(schedule).toHaveLength(2);
    expect(JSON.stringify(schedule)).not.toContain("real-");
  });

  it("explains mistakes to the model and changes nothing", async () => {
    const mistakes: [string, unknown, string][] = [
      ["create_event", { ...shoot, start: "3 PM" }, "Use HH:MM"],
      ["create_event", { ...shoot, end: "14:00" }, "end must be after"],
      ["create_event", { ...shoot, date: "2027-01-06" }, "It is now 2027-01-07"],
      ["create_event", { ...shoot, date: "2027-02-30" }, "date"],
      ["move_event", { name: "real-call-id", date: "2027-01-09", start: "10:00" }, "nothing named"],
      ["block_days", { period: "2027-01-01 to 2027-12-31", weekdays: [] }, "at most 92 days"],
      ["set_weekly_hours", { weekdays: ["monday"], ranges: [{ start: "15:00", end: "10:00" }] }, "end after it starts"],
      ["drop_database", {}, "no tool named"],
    ];
    for (const [tool, input, message] of mistakes) {
      expect(await toolbox.run(tool, input)).toEqual({ error: expect.stringContaining(message) });
    }
    expect(calendar.items).toEqual([call]);
  });

  it("moves an event and keeps its length, but not a call", async () => {
    await toolbox.run("create_event", shoot);
    expect(await toolbox.run("move_event", { name: "event-1", date: "2027-01-09", start: "10:00" })).toMatchObject({
      moved: [{ when: "saturday 2027-01-09, 10:00 AM to 12:00 PM", before: "friday 2027-01-08, 3:00 PM to 5:00 PM" }],
    });

    await toolbox.run("list_schedule", { period: "2027-01-08 to 2027-01-08" });
    expect(await toolbox.run("move_event", { name: "call-2", date: "2027-01-09", start: "10:00" })).toEqual({
      error: "call-2 is a call, and this tool only works with: event",
    });
  });

  it("only asks before cancelling, and asks once", async () => {
    await toolbox.run("list_schedule", { period: "2027-01-08 to 2027-01-08" });
    await toolbox.run("cancel", { name: "call-1" });
    await toolbox.run("cancel", { name: "call-1" });

    expect(calendar.items).toEqual([call]);
    expect(toolbox.confirmations).toEqual([
      { action: "cancel_call", id: "real-call-id", title: "Call with Meera Iyer", startsAt: call.startsAt, endsAt: call.endsAt },
    ]);
  });

  it("plans several events on different free days, spread over the period", async () => {
    calendar.free = [8, 8, 9, 10, 11].map((day, i) => ({
      date: `2027-01-${String(day).padStart(2, "0")}`,
      start: i === 1 ? "18:00" : "08:00",
      end: "21:00",
    }));
    const plan = { title: "Shoot", type: "shoot", minutes: 120, period: "2027-01-08 to 2027-01-31" };

    expect(await toolbox.run("plan_events", { ...plan, count: 2 })).toMatchObject({
      asked: 2,
      added: 2,
      saved: [{ when: "friday 2027-01-08, 8:00 AM to 10:00 AM" }, { when: "sunday 2027-01-10, 8:00 AM to 10:00 AM" }],
    });
    expect(await toolbox.run("plan_events", { ...plan, count: 8 })).toMatchObject({ asked: 8, added: 4 });
  });

  it("blocks only the chosen weekdays, and says what is still booked on them", async () => {
    const result = await toolbox.run("block_days", { period: "2027-01-08 to 2027-01-17", weekdays: ["friday", "saturday"] });
    // The 16th was already a day off.
    expect(result).toMatchObject({
      daysOff: ["2027-01-08", "2027-01-09", "2027-01-15"],
      stillBookedOnThoseDays: [{ title: "Call with Meera Iyer" }],
    });
    expect(calendar.availability.unavailable).toHaveLength(4);
  });

  it("clears the hours on a weekday and leaves the others", async () => {
    await toolbox.run("set_weekly_hours", { weekdays: ["monday"], ranges: [{ start: "10:00", end: "13:00" }] });
    await toolbox.run("set_weekly_hours", { weekdays: ["sunday"], ranges: [] });
    expect(calendar.availability.weekly).toMatchObject({ 0: [], 1: [{ start: "10:00", end: "13:00" }] });
  });
});

it("accepts a weekday instead of a date, and refuses a date that does not exist", async () => {
  const shoot = { title: "Shoot", type: "shoot", start: "15:00" };
  expect(await toolbox.run("create_event", { ...shoot, date: "friday" })).toMatchObject({
    saved: [{ when: "friday 2027-01-08, 3:00 PM to 4:00 PM" }],
  });
  expect(await toolbox.run("create_event", { ...shoot, date: "2027-02-30" })).toHaveProperty("error");
  expect(await toolbox.run("create_event", { ...shoot, date: "someday" })).toHaveProperty("error");
  expect(await toolbox.run("create_event", { ...shoot, date: "unknown" })).toEqual({
    error: expect.stringContaining("did not say which day"),
  });
  expect(await toolbox.run("list_schedule", {})).toHaveLength(2);
});

it("finds an event by a part of its title, and asks when more than one matches", async () => {
  const add = (title: string, start: string) => toolbox.run("create_event", { title, type: "shoot", date: "friday", start });
  await add("Beach shoot", "15:00");
  await add("Studio shoot", "17:00");
  const move = (name: string) => toolbox.run("move_event", { name, date: "saturday", start: "10:00" });

  expect(await move("beach")).toMatchObject({ moved: [{ title: "Beach shoot", when: "saturday 2027-01-09, 10:00 AM to 11:00 AM" }] });
  expect(await move("shoot")).toEqual({ error: expect.stringContaining("More than one matches") });
  expect(await move("dentist")).toEqual({ error: expect.stringMatching(/nothing named dentist.*Beach shoot.*Studio shoot/) });
  expect(await toolbox.run("cancel", { name: "meera" })).toMatchObject({ title: "Call with Meera Iyer" });
  expect(await toolbox.run("list_schedule", { period: "2027-01-09 to 2027-01-08" })).toHaveProperty("error");
});

it("knows which days a weekend has", async () => {
  expect(await toolbox.run("block_days", { period: "next week", weekdays: ["weekend"] })).toMatchObject({ daysOff: ["2027-01-17"] }); // the 16th is off already
});

it("keeps to what the creator said about days and length", async () => {
  const ask = (message: string) => new CalendarToolbox(calendar, NOW, { message, isFollowUp: false });
  const shoot = { title: "Shoot", type: "shoot", start: "15:00" };

  expect(await ask("Book a shoot tomorrow at 3 PM for 2 hours").run("create_event", { ...shoot, date: "tomorrow", minutes: 120 })).toMatchObject({
    saved: [{ when: "friday 2027-01-08, 3:00 PM to 5:00 PM" }],
  });
  expect(await ask("Add a shoot at 3 PM").run("create_event", { ...shoot, date: "today" })).toHaveProperty("error");
  // Without the weekdays, this would block the whole month.
  expect(await ask("Keep weekends free in February").run("block_days", { period: "february", weekdays: [] })).toHaveProperty("error");
  // And this would block only the weekend in it.
  const trip = "2027-02-01 to 2027-02-05";
  const blockTrip = (weekdays: string[]) => ask("Take 1 February to 5 February off").run("block_days", { period: trip, weekdays });
  expect(await blockTrip(["weekend"])).toHaveProperty("error");
  expect(await blockTrip([])).toMatchObject({ daysOff: { length: 5 } });
  expect(await ask("I am off on Sundays").run("block_days", { period: "unknown", weekdays: ["sunday"] })).toMatchObject({ saved: "every week" });
  expect(calendar.availability.weekly[0]).toEqual([]);
  expect(await toolbox.run("cancel", { name: "my call with Meera" })).toMatchObject({ title: "Call with Meera Iyer" });
  expect(await ask("Move my shoot to 6 PM").run("move_event", { name: "shoot", date: "unknown", start: "18:00" })).toMatchObject({
    moved: [{ when: "friday 2027-01-08, 6:00 PM to 8:00 PM" }],
  });
});
