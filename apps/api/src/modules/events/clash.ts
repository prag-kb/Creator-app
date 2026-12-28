import moment from "moment";
import type { Availability, Priority, TimeRange, Weekday } from "@creatorapp/shared";
import { istDateString, istWallClock } from "../../lib/istTime.js";

// The clash rules. These functions don't touch the database, so they are easy to test.

// An event or an accepted call, with only what the rules need.
export type CalendarItem = {
  id: string;
  kind: "event" | "call";
  title: string;
  startsAt: Date;
  endsAt: Date;
  priority: Priority;
  timeSetAt: Date; // when it got its current time
};

export type Slot = { startsAt: Date; endsAt: Date };

const RANK = { low: 1, normal: 2, high: 3 };
const EVENT_HOURS: TimeRange[] = [{ start: "08:00", end: "21:00" }];
const MINUTE_MS = 60 * 1000;
const STEP_MS = 15 * MINUTE_MS;
const ANSWER_MS = 30 * MINUTE_MS; // how long the creator has to answer a clash
const LAST_CHANCE_MS = 10 * MINUTE_MS; // don't wait longer than this before the start
const BREAK_MIN = 30; // between the end of one thing and the start of the one that moves
const DAYS_TO_SEARCH = 30;

// Two things overlap when each one starts before the other ends.
// One that starts exactly when the other ends is fine.
export function findClashes(item: CalendarItem, calendar: CalendarItem[]) {
  return calendar.filter(
    (other) => other.id !== item.id && item.startsAt < other.endsAt && other.startsAt < item.endsAt,
  );
}

// The higher priority keeps its time. When they are equal, the one booked first keeps it.
export function decideClash(a: CalendarItem, b: CalendarItem) {
  const isTie = a.priority === b.priority;
  // The ids decide in the rare case that both times are equal, so the answer is always the same.
  const isOlder = a.timeSetAt < b.timeSetAt || (a.timeSetAt.getTime() === b.timeSetAt.getTime() && a.id < b.id);
  const aKeeps = isTie ? isOlder : RANK[a.priority] > RANK[b.priority];
  return aKeeps ? { keeps: a, moves: b, isTie } : { keeps: b, moves: a, isTie };
}

// The next free time that is long enough, or null when there is none in the next 30 days.
// It starts 30 minutes after the end of what is in the way. If something else is there too, 30 minutes after that one.
export function findFreeSlot(item: CalendarItem, calendar: CalendarItem[], availability: Availability, now: Date): Slot | null {
  const minutes = moment(item.endsAt).diff(item.startsAt, "minutes");

  const pushPastClashes = (from: Date) => {
    let slot = { startsAt: from, endsAt: moment(from).add(minutes, "minutes").toDate() };
    let clashes = findClashes({ ...item, ...slot }, calendar);
    while (clashes.length > 0) {
      const lastEnd = moment.max(clashes.map((clash) => moment(clash.endsAt)));
      const startsAt = lastEnd.add(BREAK_MIN, "minutes").toDate();
      slot = { startsAt, endsAt: moment(startsAt).add(minutes, "minutes").toDate() };
      clashes = findClashes({ ...item, ...slot }, calendar);
    }
    return slot;
  };

  const earliest = pushPastClashes(item.startsAt > now ? item.startsAt : now).startsAt;
  for (let day = 0; day <= DAYS_TO_SEARCH; day++) {
    for (const hours of allowedHours(item, istDateString(earliest, day), availability)) {
      const opens = istWallClock(earliest, day, hours.start);
      const closes = istWallClock(earliest, day, hours.end);
      const slot = pushPastClashes(opens > earliest ? opens : earliest);
      if (slot.endsAt <= closes) return slot;
    }
  }
  return null;
}

// The free stretches on one day where an event of this length fits.
export function findFreeStretches(date: string, minutes: number, calendar: CalendarItem[], availability: Availability, now: Date) {
  const isDayOff = availability.unavailable.some((days) => days.from <= date && date <= days.to);
  if (isDayOff) return [];

  const free: Slot[] = [];
  for (const hours of EVENT_HOURS) {
    const closes = new Date(`${date}T${hours.end}:00+05:30`);
    let from = nextQuarter(new Date(Math.max(Date.parse(`${date}T${hours.start}:00+05:30`), now.getTime())));
    const add = (to: Date) => {
      if (to.getTime() - from.getTime() >= minutes * MINUTE_MS) free.push({ startsAt: from, endsAt: to });
    };
    for (const item of [...calendar].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())) {
      if (item.endsAt <= from || item.startsAt >= closes) continue;
      add(item.startsAt);
      from = nextQuarter(item.endsAt);
    }
    add(closes);
  }
  return free;
}

function nextQuarter(at: Date) {
  return new Date(Math.ceil(at.getTime() / STEP_MS) * STEP_MS);
}

// Goes through the whole calendar, the strongest first, and finds a place for each one.
// It changes nothing itself: it returns what to move, and which clashes wait for the creator.
export function arrangeCalendar(items: CalendarItem[], availability: Availability, now: Date) {
  const hasStarted = (item: CalendarItem) => item.startsAt <= now;
  const strongestFirst = [...items].sort((a, b) => {
    // Something that has started can't move any more, so it goes first.
    if (hasStarted(a) !== hasStarted(b)) return hasStarted(a) ? -1 : 1;
    return decideClash(a, b).keeps === a ? -1 : 1;
  });

  let calendar = items;
  const placed: CalendarItem[] = [];
  const moves: { item: CalendarItem; slot: Slot }[] = [];
  const clashes: { item: CalendarItem; other: CalendarItem; slot: Slot | null; movesAt: Date | null }[] = [];

  for (const item of strongestFirst) {
    const [other, ...more] = findClashes(item, placed);
    if (!other) {
      placed.push(item);
      continue;
    }

    const slot = hasStarted(item) ? null : findFreeSlot(item, calendar, availability, now);
    const movesAt = answerBy(item);
    const isTie = [other, ...more].every((one) => one.priority === item.priority);

    if (!slot || (isTie && now < movesAt)) {
      placed.push(item);
      clashes.push({ item, other, slot, movesAt: slot && movesAt });
    } else {
      const moved = { ...item, ...slot };
      calendar = calendar.map((one) => (one.id === item.id ? moved : one));
      placed.push(moved);
      moves.push({ item, slot });
    }
  }
  // Look for the free times again, because something else may have moved there meanwhile.
  const waiting = clashes.map((clash) => {
    const slot = clash.slot && findFreeSlot(clash.item, calendar, availability, now);
    return { ...clash, slot, movesAt: slot && clash.movesAt };
  });
  return { moves, clashes: waiting };
}

// 30 minutes after the clash began, or 10 minutes before the start if that is sooner.
function answerBy(item: CalendarItem) {
  return new Date(Math.min(item.timeSetAt.getTime() + ANSWER_MS, item.startsAt.getTime() - LAST_CHANCE_MS));
}

// Nothing moves to a day off. Calls stay inside the weekly hours, and events between 8 AM and 9 PM.
function allowedHours(item: CalendarItem, date: string, availability: Availability) {
  const isDayOff = availability.unavailable.some((days) => days.from <= date && date <= days.to);
  if (isDayOff) return [];
  if (item.kind === "event") return EVENT_HOURS;

  const weekday = new Date(date).getUTCDay() as Weekday;
  return [...availability.weekly[weekday]].sort((a, b) => a.start.localeCompare(b.start));
}
