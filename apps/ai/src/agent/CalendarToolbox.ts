import { availabilitySchema, EVENT_TITLE_MAX, type AgentConfirmation, type TimeRange, type Weekday } from "@creatorapp/shared";
import { z } from "zod";
import type { CreatorCalendar, ScheduleItem } from "./CreatorCalendar.js";
import {
  datesBetween,
  describeTime,
  readDay,
  readPeriod,
  toIndiaDate,
  toMoment,
  WEEKDAYS,
  weekdayOf,
  type WeekdayName,
} from "./istTime.js";
import { patternsFor, type CreatorRequest, type WordPatterns } from "./creatorWords.js";
import { defineTool, ToolError, type Tool } from "./Tool.js";

// Something that affects another person or can't be undone. Only the creator's Yes button does it.
export type Confirmation = AgentConfirmation;

const MAX_DAYS = 92;
const MAX_LISTED = 30; // a small model can only read a few thousand words at once
const MINUTE_MS = 60 * 1000;

const title = z.string().trim().min(1).max(EVENT_TITLE_MAX);
const type = z.enum(["shoot", "appointment", "blocked"]);
const priority = z
  .enum(["low", "normal", "high"])
  .default("normal")
  .describe("normal, unless the creator says how important it is");
const IGNORED_WORDS = ["my", "the", "a", "an", "event", "appointment", "with"]; // so "my dentist appointment" finds "Dentist"
const CANCEL_ACTIONS = { event: "delete_event", call: "cancel_call", request: "decline_request" } as const;
const itemName = z.string().trim().min(1).describe('its title, such as "dentist", or its name from list_schedule');

// The agent's tools for one request. Make a new one for each request.
export class CalendarToolbox {
  readonly tools: Tool[];

  // What the creator still has to say Yes to.
  readonly confirmations: Confirmation[] = [];

  // Short names such as "event-1" for the real ids. The model can only use names we gave it.
  private names = new Map<string, string>();

  constructor(
    private calendar: CreatorCalendar,
    private now = new Date(),
    request?: CreatorRequest,
  ) {
    this.tools = this.makeTools(patternsFor(request));
  }

  // The model copies the creator's words, such as "friday" or "next month", and our code works out the dates.
  // Small models get dates wrong.
  private makeTools(patterns: WordPatterns): Tool[] {
    const time = z.string().regex(patterns.time, "Use HH:MM, 24-hour, as the creator said it").describe("HH:MM");
    const day = z.string().regex(patterns.day).refine(hasRealDates, "This date does not exist").describe("DAY");
    const period = z.string().regex(patterns.period).refine(hasRealDates, "This date does not exist").describe("PERIOD");
    const weekdays = z.array(z.string().regex(patterns.weekday).describe("WEEKDAY"));
    // The weekdays are given exactly when the creator named some. Without them, "weekends in May" would block all of May.
    const daysToBlock = weekdays.min(patterns.namesWeekdays ? 1 : 0).max(patterns.namesWeekdays === false ? 0 : 7);

    return [
      defineTool({
        name: "list_schedule",
        description:
          "Lists events, booked calls and unanswered call requests, with any clashes. Leave out the period to see everything coming up.",
        input: z.object({ period: period.optional() }),
        run: async (input) => {
          const dates = input.period && input.period !== "unknown" ? this.readDates(input.period) : null;
          const items = await this.calendar.getSchedule();
          const found = items.filter((item) => !dates || isOnDates(item, dates.from, dates.to));
          const listed = found.slice(0, MAX_LISTED).map((item) => this.describe(item));
          const more = found.length - listed.length;
          return more > 0 ? [...listed, `${more} more. Use a shorter period to see them`] : listed;
        },
      }),
      defineTool({
        name: "get_availability",
        description: "Shows the weekly hours for calls and the days off.",
        input: z.object({}),
        run: async () => {
          const { weekly, unavailable } = await this.calendar.getAvailability();
          return {
            weeklyHours: Object.fromEntries(WEEKDAYS.map((name, day) => [name, weekly[day as Weekday]])),
            daysOff: unavailable.map(({ from, to, note }) => ({ from, to, note })),
          };
        },
      }),
      defineTool({
        name: "find_free_times",
        description: "Only for questions such as: when am I free? Lists free times for an event of this length. It adds nothing.",
        input: z.object({ period, minutes: z.int().min(15).max(780) }),
        run: async ({ period, minutes }) => {
          const { from, to } = this.readDates(period);
          const free = await this.calendar.findFreeTimes(from, to, minutes);
          return free.slice(0, 20).map((slot) => ({ weekday: WEEKDAYS[weekdayOf(slot.date)], ...slot }));
        },
      }),
      defineTool({
        name: "create_event",
        description: "Adds one shoot, appointment or blocked time. Give the end or the minutes. Without them, it lasts one hour.",
        input: z.object({
          title,
          type,
          priority,
          date: day,
          start: time,
          end: time.optional(),
          minutes: z.int().min(15).max(780).optional(),
        }),
        run: async (input) => {
          const date = this.readDate(input.date);
          if (input.end && input.end <= input.start) throw new ToolError("The end must be after the start");
          const startsAt = toMoment(date, input.start);
          this.checkFuture(startsAt);
          const endsAt = input.end ? toMoment(date, input.end) : addMinutes(startsAt, input.minutes ?? 60);
          return this.change(() =>
            this.calendar.addEvent({ title: input.title, type: input.type, priority: input.priority, startsAt, endsAt }),
          );
        },
      }),
      defineTool({
        name: "plan_events",
        description:
          "Finds free days in a period and adds several events on them. Use it for goals such as: I want 8 shoots this month.",
        input: z.object({ title, type, priority, count: z.int().min(1).max(20), minutes: z.int().min(15).max(780), period }),
        run: async ({ count, minutes, period, ...event }) => {
          const { from, to } = this.readDates(period);
          const firstOfEachDay = new Map<string, string>();
          for (const free of await this.calendar.findFreeTimes(from, to, minutes)) {
            if (!firstOfEachDay.has(free.date)) firstOfEachDay.set(free.date, free.start);
          }
          const chosen = spreadOut([...firstOfEachDay], count);
          const result = await this.change(async () => {
            for (const [day, start] of chosen) {
              const startsAt = toMoment(day, start);
              await this.calendar.addEvent({ ...event, startsAt, endsAt: addMinutes(startsAt, minutes) });
            }
          });
          return { asked: count, added: chosen.length, ...result };
        },
      }),
      defineTool({
        name: "move_event",
        description:
          "Moves an event to another time and keeps its length. It can't move calls. With the date unknown, it stays on the same day.",
        input: z.object({ name: itemName, date: day, start: time }),
        run: async (input) => {
          const event = await this.find(input.name, ["event"]);
          const date = input.date === "unknown" ? toIndiaDate(event.startsAt) : this.readDate(input.date);
          const startsAt = toMoment(date, input.start);
          this.checkFuture(startsAt);
          const minutes = (Date.parse(event.endsAt) - Date.parse(event.startsAt)) / MINUTE_MS;
          return this.change(() => this.calendar.moveEvent(event.id, startsAt, addMinutes(startsAt, minutes)));
        },
      }),
      defineTool({
        name: "block_days",
        description:
          "Takes whole days off, so nobody can book calls. weekdays are the days to take off in that period, such as weekend. An empty list means every day.",
        input: z.object({ period, weekdays: daysToBlock, note: z.string().trim().max(80).default("") }),
        run: async ({ period, weekdays: only, note }) => {
          // "I am off on Sundays" names no period, so it means every week.
          if (period === "unknown" && only.length > 0) return this.setWeeklyHours(only, []);
          const { from, to } = this.readDates(period);
          const availability = await this.calendar.getAvailability();
          const isOff = (day: string) => availability.unavailable.some((off) => off.from <= day && day <= off.to);
          const days = datesBetween(from, to).filter(
            (day) => !isOff(day) && (only.length === 0 || toWeekdays(only).includes(nameOf(day))),
          );
          const added = days.map((day) => ({ id: crypto.randomUUID(), from: day, to: day, note }));
          await this.calendar.saveAvailability({ ...availability, unavailable: [...availability.unavailable, ...added] });

          const schedule = await this.calendar.getSchedule();
          const stillBooked = schedule.filter((item) => days.includes(toIndiaDate(item.startsAt)));
          return { daysOff: days, stillBookedOnThoseDays: stillBooked.map((item) => this.describe(item)) };
        },
      }),
      defineTool({
        name: "set_weekly_hours",
        description:
          "Sets the hours for calls on some weekdays, every week. No ranges means the creator is off on those weekdays.",
        input: z.object({ weekdays: weekdays.min(1), ranges: z.array(z.object({ start: time, end: time })).max(5) }),
        run: ({ weekdays: names, ranges }) => this.setWeeklyHours(names, ranges),
      }),
      defineTool({
        name: "cancel",
        description:
          "Deletes an event, cancels a call or declines a request. The creator must press Yes first, so nothing changes yet.",
        input: z.object({ name: itemName }),
        run: async ({ name }) => {
          const { id, kind, title, startsAt, endsAt } = await this.find(name, ["event", "call", "request"]);
          if (!this.confirmations.some((one) => one.id === id)) {
            this.confirmations.push({ action: CANCEL_ACTIONS[kind], id, title, startsAt, endsAt });
          }
          return { status: "Not done yet. Tell the creator to press Yes below to do it.", title };
        },
      }),
    ];
  }

  // Runs a tool the model asked for. The model sees its own mistakes, so it can correct them.
  async run(name: string, input: unknown): Promise<unknown> {
    const tool = this.tools.find((one) => one.name === name);
    if (!tool) return { error: `There is no tool named ${name}` };
    try {
      return await tool.run(input);
    } catch (err) {
      if (err instanceof ToolError) return { error: err.message };
      throw err;
    }
  }

  private async setWeeklyHours(names: string[], ranges: TimeRange[]) {
    const availability = await this.calendar.getAvailability();
    const weekly = { ...availability.weekly };
    for (const name of toWeekdays(names)) weekly[WEEKDAYS.indexOf(name) as Weekday] = ranges;

    const checked = availabilitySchema.safeParse({ ...availability, weekly });
    if (!checked.success) throw new ToolError("Each range must end after it starts, and ranges can't overlap or touch");
    await this.calendar.saveAvailability(checked.data);
    return { saved: "every week", weekdays: names, ranges: ranges.length > 0 ? ranges : "off" };
  }

  // Makes a change, then reports what is different, because the clash rules can move other things too.
  private async change(makeChange: () => Promise<void>) {
    const before = new Map((await this.calendar.getSchedule()).map((item) => [item.id, item]));
    await makeChange();
    const after = await this.calendar.getSchedule();

    const added = after.filter((item) => !before.has(item.id));
    const moved = after.filter((item) => before.has(item.id) && before.get(item.id)?.startsAt !== item.startsAt);
    return {
      saved: added.map((item) => this.describe(item)),
      moved: moved.map((item) => ({ ...this.describe(item), before: describeTime(before.get(item.id)!) })),
      clashes: after.filter((item) => item.clash).map((item) => this.describe(item)),
    };
  }

  private describe(item: ScheduleItem) {
    return {
      name: this.nameFor(item),
      title: item.title,
      when: describeTime(item),
      ...(item.priority !== "normal" && { priority: item.priority }),
      ...(item.clash && { clash: describeClash(item.clash) }),
    };
  }

  private nameFor({ id, kind }: ScheduleItem) {
    for (const [name, knownId] of this.names) if (knownId === id) return name;
    const name = `${kind}-${this.names.size + 1}`;
    this.names.set(name, id);
    return name;
  }

  // Finds an item by the name we gave it, or by a part of its title.
  private async find(name: string, kinds: ScheduleItem["kind"][]) {
    const schedule = await this.calendar.getSchedule();
    const id = this.names.get(name.toLowerCase());
    const words = name
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word && !IGNORED_WORDS.includes(word));
    const hasAllWords = (title: string) => words.length > 0 && words.every((word) => title.toLowerCase().includes(word));
    const named = schedule.filter((item) => (id ? item.id === id : hasAllWords(item.title)));
    const found = named.filter((item) => kinds.includes(item.kind));
    if (found.length === 1) return found[0]!;

    // The model gets the choices, so it can correct itself or ask the creator.
    if (found.length > 1) throw new ToolError(`More than one matches: ${this.list(found)}. Ask the creator which one`);
    if (named[0]) throw new ToolError(`${name} is a ${named[0].kind}, and this tool only works with: ${kinds.join(", ")}`);
    const choices = schedule.filter((item) => kinds.includes(item.kind));
    throw new ToolError(`There is nothing named ${name}. There is: ${this.list(choices) || "nothing"}`);
  }

  private list(items: ScheduleItem[]) {
    return items
      .slice(0, MAX_LISTED)
      .map((item) => `${this.nameFor(item)} (${item.title}, ${describeTime(item)})`)
      .join("; ");
  }

  private readDate(word: string) {
    if (word === "unknown") throw new ToolError("The creator did not say which day. Use answer to ask for it");
    return readDay(word, this.now);
  }

  private readDates(words: string) {
    if (words === "unknown") {
      throw new ToolError("The creator did not say which period. Use answer to ask for it");
    }
    const { from, to } = readPeriod(words, this.now);
    if (to < from) throw new ToolError("The last date must not be before the first");
    if (to < toIndiaDate(this.now)) throw new ToolError(`Those days are over. It is now ${toIndiaDate(this.now)}`);
    if (datesBetween(from, to).length > MAX_DAYS) throw new ToolError(`Use at most ${MAX_DAYS} days at a time`);
    return { from, to };
  }

  private checkFuture(startsAt: string) {
    if (new Date(startsAt) <= this.now) throw new ToolError(`That time has passed. It is now ${toIndiaDate(this.now)}`);
  }
}

// A full sentence, because the model sometimes said that the event had already moved.
function describeClash({ withTitle, freeSlot }: NonNullable<ScheduleItem["clash"]>) {
  const later = freeSlot
    ? `If the creator changes nothing in 30 minutes, it moves to ${describeTime(freeSlot)}`
    : "There is no free time to move it to";
  return `Clashes with ${withTitle}. It has not moved yet. ${later}`;
}

function toWeekdays(words: string[]) {
  return words.flatMap((word) => {
    if (word === "weekend") return ["saturday", "sunday"];
    return word === "weekday" ? WEEKDAYS.slice(1, 6) : [word];
  }) as WeekdayName[];
}

function nameOf(day: string): WeekdayName {
  return WEEKDAYS[weekdayOf(day)];
}

function isOnDates(item: ScheduleItem, from: string, to: string) {
  const day = toIndiaDate(item.startsAt);
  return from <= day && day <= to;
}

function addMinutes(moment: string, minutes: number) {
  return new Date(Date.parse(moment) + minutes * MINUTE_MS).toISOString();
}

function hasRealDates(words: string) {
  return (words.match(/\d{4}-\d{2}-\d{2}/g) ?? []).every((date) => z.iso.date().safeParse(date).success);
}

// Picks some items at even distances, so 4 shoots in a month are not on 4 days in a row.
function spreadOut<Item>(items: Item[], count: number) {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]);
}
