import type { Availability } from "@creatorapp/shared";
import { describe, expect, it } from "vitest";
import { arrangeCalendar, decideClash, findClashes, findFreeSlot, type CalendarItem } from "../../src/modules/events/clash.js";

// 8 January 2027 is a Friday. All times are in India.
const at = (day: number, time: string) => new Date(`2027-01-${String(day).padStart(2, "0")}T${time}:00+05:30`);
const NOW = at(7, "10:00");

let nextId = 0;
function item(start: Date, end: Date, more: Partial<CalendarItem> = {}): CalendarItem {
  return {
    id: `item-${nextId++}`,
    kind: "event",
    title: "Shoot",
    startsAt: start,
    endsAt: end,
    priority: "normal",
    timeSetAt: at(1, "09:00"),
    ...more,
  };
}

const availability: Availability = {
  timeZone: "Asia/Kolkata",
  weekly: {
    0: [],
    1: [{ start: "10:00", end: "13:00" }],
    2: [],
    3: [],
    4: [],
    5: [
      { start: "15:00", end: "18:00" }, // not in order on purpose
      { start: "10:00", end: "13:00" },
    ],
    6: [],
  },
  unavailable: [],
  rules: { breakMin: 15, noticeHours: 24, bookAheadDays: 30 },
};

describe("findClashes", () => {
  const shoot = item(at(8, "15:00"), at(8, "17:00"));

  it.each([
    ["starts during it", "16:00", "18:00", true],
    ["ends during it", "14:00", "15:30", true],
    ["sits inside it", "15:30", "16:00", true],
    ["covers it", "14:00", "18:00", true],
    ["has the same time", "15:00", "17:00", true],
    ["ends as it starts", "14:00", "15:00", false],
    ["starts as it ends", "17:00", "18:00", false],
  ])("one that %s", (_name, start, end, clashes) => {
    const other = item(at(8, start), at(8, end));
    expect(findClashes(shoot, [other])).toEqual(clashes ? [other] : []);
  });

  it("never clashes with itself, so an event can move by a few minutes", () => {
    const moved = { ...shoot, startsAt: at(8, "15:30"), endsAt: at(8, "17:30") };
    expect(findClashes(moved, [shoot])).toEqual([]);
  });
});

describe("decideClash", () => {
  const early = { timeSetAt: at(1, "09:00") };
  const late = { timeSetAt: at(2, "09:00") };
  const time = [at(8, "15:00"), at(8, "17:00")] as const;

  it("the higher priority keeps its time, even when it was booked later", () => {
    const normal = item(...time, { ...early, priority: "normal" });
    const high = item(...time, { ...late, priority: "high" });
    const low = item(...time, { ...early, priority: "low" });
    expect(decideClash(normal, high)).toEqual({ keeps: high, moves: normal, isTie: false });
    expect(decideClash(high, normal)).toEqual({ keeps: high, moves: normal, isTie: false });
    expect(decideClash(low, normal)).toEqual({ keeps: normal, moves: low, isTie: false });
  });

  it("with equal priorities, the one booked first keeps its time", () => {
    const first = item(...time, early);
    const second = item(...time, late);
    expect(decideClash(first, second)).toEqual({ keeps: first, moves: second, isTie: true });
    expect(decideClash(second, first)).toEqual({ keeps: first, moves: second, isTie: true });
  });
});

describe("findFreeSlot", () => {
  const call = item(at(8, "11:00"), at(8, "11:30"), { kind: "call" });

  it("an event moves to 30 minutes after the end of what is in the way", () => {
    const shoot = item(at(8, "15:00"), at(8, "17:00"));
    const other = item(at(8, "16:00"), at(8, "17:30"));
    expect(findFreeSlot(shoot, [shoot, other], availability, NOW)).toEqual({
      startsAt: at(8, "18:00"),
      endsAt: at(8, "20:00"),
    });
  });

  it("when something else is there too, it goes 30 minutes after the end of that one", () => {
    const dentist = item(at(8, "10:00"), at(8, "11:00"));
    const shoot = item(at(8, "10:00"), at(8, "11:00"));
    const nextCall = item(at(8, "12:00"), at(8, "12:30"), { kind: "call" });
    expect(findFreeSlot(dentist, [dentist, shoot, nextCall], availability, NOW)).toEqual({
      startsAt: at(8, "13:00"),
      endsAt: at(8, "14:00"),
    });
  });

  it("an event that doesn't fit before 9 PM goes to 8 AM the next day", () => {
    const shoot = item(at(8, "18:00"), at(8, "20:00"));
    const other = item(at(8, "18:00"), at(8, "20:00"));
    expect(findFreeSlot(shoot, [other], availability, NOW)).toEqual({ startsAt: at(9, "08:00"), endsAt: at(9, "10:00") });
  });

  it("a call stays inside the weekly hours", () => {
    const morning = item(at(8, "11:00"), at(8, "13:00"));
    expect(findFreeSlot(call, [morning], availability, NOW)?.startsAt).toEqual(at(8, "15:00"));
    const allFriday = item(at(8, "08:00"), at(8, "21:00"));
    expect(findFreeSlot(call, [allFriday], availability, NOW)?.startsAt).toEqual(at(11, "10:00"));
  });

  it("skips days off", () => {
    const daysOff = { ...availability, unavailable: [{ id: "1", from: "2027-01-08", to: "2027-01-11", note: "" }] };
    const shoot = item(at(8, "15:00"), at(8, "17:00"));
    expect(findFreeSlot(shoot, [], daysOff, NOW)?.startsAt).toEqual(at(12, "08:00"));
    expect(findFreeSlot(call, [], daysOff, NOW)?.startsAt).toEqual(at(15, "10:00"));
  });

  it("never offers a time in the past", () => {
    const now = at(8, "16:05");
    const shoot = item(at(8, "15:00"), at(8, "16:00"));
    expect(findFreeSlot(shoot, [], availability, now)?.startsAt).toEqual(now);
  });

  it("uses the date in India, also when it is still the day before in UTC", () => {
    const lateNight = at(9, "00:30"); // 7 PM on the 8th in UTC
    const shoot = item(at(8, "23:00"), at(9, "00:00"));
    expect(findFreeSlot(shoot, [], availability, lateNight)?.startsAt).toEqual(at(9, "08:00"));
  });

  it("returns null when nothing fits", () => {
    const tooLong = item(at(8, "08:00"), at(8, "22:00"));
    expect(findFreeSlot(tooLong, [], availability, NOW)).toBeNull();
    const noHours = { ...availability, weekly: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] } };
    expect(findFreeSlot(call, [], noHours, NOW)).toBeNull();
  });
});

describe("arrangeCalendar", () => {
  const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);
  const early = item(at(8, "15:00"), at(8, "17:00"), { timeSetAt: minutesAgo(600) });
  const slotAfterEarly = { startsAt: at(8, "17:30"), endsAt: at(8, "19:30") };

  it("does nothing when nothing clashes", () => {
    const other = item(at(8, "17:00"), at(8, "18:00"));
    expect(arrangeCalendar([early, other], availability, NOW)).toEqual({ moves: [], clashes: [] });
  });

  it("moves the lower priority at once", () => {
    const high = item(at(8, "15:00"), at(8, "17:00"), { priority: "high", timeSetAt: NOW });
    expect(arrangeCalendar([early, high], availability, NOW)).toEqual({
      moves: [{ item: early, slot: slotAfterEarly }],
      clashes: [],
    });
  });

  it("same priority: the later one waits 30 minutes, then moves", () => {
    const later = item(at(8, "15:00"), at(8, "17:00"), { timeSetAt: NOW });
    const movesAt = new Date(NOW.getTime() + 30 * 60_000);
    expect(arrangeCalendar([later, early], availability, NOW)).toEqual({
      moves: [],
      clashes: [{ item: later, other: early, slot: slotAfterEarly, movesAt }],
    });
    const justBefore = new Date(movesAt.getTime() - 1);
    expect(arrangeCalendar([later, early], availability, justBefore).moves).toEqual([]);
    expect(arrangeCalendar([later, early], availability, movesAt)).toEqual({
      moves: [{ item: later, slot: slotAfterEarly }],
      clashes: [],
    });
  });

  it("waits less when the event starts soon", () => {
    const now = at(8, "14:40");
    const later = item(at(8, "15:00"), at(8, "17:00"), { timeSetAt: now });
    expect(arrangeCalendar([early, later], availability, now).clashes[0]!.movesAt).toEqual(at(8, "14:50"));
  });

  it("something that has started never moves", () => {
    const now = at(8, "15:10");
    const high = item(at(8, "15:30"), at(8, "17:30"), { priority: "high", timeSetAt: now });
    const { moves } = arrangeCalendar([early, high], availability, now);
    expect(moves).toEqual([{ item: high, slot: slotAfterEarly }]);
  });

  it("changes nothing when there is no free time", () => {
    const allDay = item(at(8, "06:00"), at(8, "22:00"), { priority: "low" });
    expect(arrangeCalendar([early, allDay], availability, NOW)).toEqual({
      moves: [],
      clashes: [{ item: allDay, other: early, slot: null, movesAt: null }],
    });
  });

  it("two moved events don't land on each other, and nothing clashes after a move", () => {
    const high = item(at(8, "15:00"), at(8, "17:00"), { priority: "high" });
    const lows = [1, 2].map(() => item(at(8, "15:00"), at(8, "16:00"), { priority: "low" }));
    const { moves } = arrangeCalendar([...lows, high], availability, NOW);
    expect(moves.map((move) => move.slot.startsAt)).toEqual([at(8, "17:30"), at(8, "19:00")]);
  });

  it("doesn't suggest a time that was just taken", () => {
    const high = item(at(8, "11:00"), at(8, "12:00"), { priority: "high" });
    const first = item(at(8, "11:00"), at(8, "12:00"), { priority: "low", timeSetAt: minutesAgo(600) });
    const tieHigh = item(at(8, "11:00"), at(8, "12:00"), { priority: "high", timeSetAt: NOW });
    const { moves, clashes } = arrangeCalendar([high, first, tieHigh], availability, NOW);
    expect(clashes[0]!.slot!.startsAt).not.toEqual(moves[0]!.slot.startsAt);
  });
});
