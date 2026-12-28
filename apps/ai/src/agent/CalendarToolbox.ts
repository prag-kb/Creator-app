import { availabilitySchema, EVENT_TITLE_MAX, type Weekday } from "@creatorapp/shared";
import { z } from "zod";
import type { CreatorCalendar, ScheduleItem } from "./CreatorCalendar.js";
import { datesBetween, describeTime, toIndiaDate, toMoment, WEEKDAYS, weekdayOf, type WeekdayName } from "./istTime.js";
import { defineTool, ToolError } from "./Tool.js";

// Something that affects another person or can't be undone. Only the creator's Yes button does it.
export type Confirmation = { action: "delete_event" | "cancel_call" | "decline_request"; id: string; title: string; when: string };

const MAX_DAYS = 92;
const MINUTE_MS = 60 * 1000;

const date = z.iso.date().describe("YYYY-MM-DD");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM, 24-hour").describe("HH:MM, 24-hour");
const title = z.string().trim().min(1).max(EVENT_TITLE_MAX);
const type = z.enum(["shoot", "appointment", "blocked"]);
const priority = z
  .enum(["low", "normal", "high"])
  .default("normal")
  .describe("Only change this when the creator says how important it is");
const weekdays = z.array(z.enum(WEEKDAYS));
const itemName = z.string().describe('The name from list_schedule, such as "event-1"');

// The agent's tools for one request. Make a new one for each request.
export class CalendarToolbox {
  // What the creator still has to say Yes to.
  readonly confirmations: Confirmation[] = [];

  // Short names such as "event-1" for the real ids. The model can only use names we gave it.
  private names = new Map<string, string>();

  constructor(
    private calendar: CreatorCalendar,
    private now = new Date(),
  ) {}

  readonly tools = [
    defineTool({
      name: "list_schedule",
      description: "Lists events, booked calls and unanswered call requests between two dates, with any clashes.",
      input: z.object({ from: date, to: date }),
      run: async ({ from, to }) => {
        const items = await this.calendar.getSchedule();
        return items.filter((item) => isOnDates(item, from, to)).map((item) => this.describe(item));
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
      description: "Finds free times for an event of this length between two dates.",
      input: z.object({ from: date, to: date, minutes: z.int().min(15).max(780) }),
      run: async ({ from, to, minutes }) => {
        checkDates(from, to);
        const free = await this.calendar.findFreeTimes(from, to, minutes);
        return free.slice(0, 20).map((slot) => ({ weekday: WEEKDAYS[weekdayOf(slot.date)], ...slot }));
      },
    }),
    defineTool({
      name: "create_event",
      description: "Adds one shoot, appointment or blocked time.",
      input: z.object({ title, type, priority, date, start: time, end: time }),
      run: async (input) => {
        if (input.end <= input.start) throw new ToolError("The end must be after the start");
        const startsAt = toMoment(input.date, input.start);
        this.checkFuture(startsAt);
        const endsAt = toMoment(input.date, input.end);
        return this.change(() => this.calendar.addEvent({ title: input.title, type: input.type, priority: input.priority, startsAt, endsAt }));
      },
    }),
    defineTool({
      name: "plan_events",
      description: "Adds several events of the same kind, on free days between two dates. Use it for goals such as 8 shoots this month.",
      input: z.object({ title, type, priority, count: z.int().min(1).max(20), minutes: z.int().min(15).max(780), from: date, to: date }),
      run: async ({ count, minutes, from, to, ...event }) => {
        checkDates(from, to);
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
      description: "Moves an event to another time and keeps its length. It can't move calls.",
      input: z.object({ name: itemName, date, start: time }),
      run: async (input) => {
        const event = await this.find(input.name, "event");
        const startsAt = toMoment(input.date, input.start);
        this.checkFuture(startsAt);
        const minutes = (Date.parse(event.endsAt) - Date.parse(event.startsAt)) / MINUTE_MS;
        return this.change(() => this.calendar.moveEvent(event.id, startsAt, addMinutes(startsAt, minutes)));
      },
    }),
    defineTool({
      name: "block_days",
      description:
        "Takes whole days off, so nobody can book calls. With weekdays, only those days in the period, such as weekends in January.",
      input: z.object({ from: date, to: date, weekdays: weekdays.optional(), note: z.string().trim().max(80).default("") }),
      run: async ({ from, to, weekdays: only, note }) => {
        checkDates(from, to);
        const availability = await this.calendar.getAvailability();
        const isOff = (day: string) => availability.unavailable.some((off) => off.from <= day && day <= off.to);
        const days = datesBetween(from, to).filter((day) => !isOff(day) && (!only?.length || only.includes(nameOf(day))));
        const added = days.map((day) => ({ id: crypto.randomUUID(), from: day, to: day, note }));
        await this.calendar.saveAvailability({ ...availability, unavailable: [...availability.unavailable, ...added] });

        const schedule = await this.calendar.getSchedule();
        const stillBooked = schedule.filter((item) => days.includes(toIndiaDate(item.startsAt)));
        return { daysOff: days, stillBookedOnThoseDays: stillBooked.map((item) => this.describe(item)) };
      },
    }),
    defineTool({
      name: "set_weekly_hours",
      description: "Sets the hours for calls on some weekdays, every week. No ranges means the creator is off on those weekdays.",
      input: z.object({ weekdays: weekdays.min(1), ranges: z.array(z.object({ start: time, end: time })).max(5) }),
      run: async ({ weekdays: names, ranges }) => {
        const availability = await this.calendar.getAvailability();
        const weekly = { ...availability.weekly };
        for (const name of names) weekly[WEEKDAYS.indexOf(name) as Weekday] = ranges;

        const checked = availabilitySchema.safeParse({ ...availability, weekly });
        if (!checked.success) throw new ToolError("Each range must end after it starts, and ranges can't overlap or touch");
        await this.calendar.saveAvailability(checked.data);
        return { weekdays: names, ranges };
      },
    }),
    this.confirmTool("delete_event", "event", "Asks the creator to confirm deleting an event. It does not delete it."),
    this.confirmTool("cancel_call", "call", "Asks the creator to confirm cancelling a booked call. It does not cancel it."),
    this.confirmTool("decline_request", "request", "Asks the creator to confirm declining a call request. It does not decline it."),
  ];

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

  private confirmTool(action: Confirmation["action"], kind: ScheduleItem["kind"], description: string) {
    return defineTool({
      name: action,
      description,
      input: z.object({ name: itemName }),
      run: async ({ name }) => {
        const item = await this.find(name, kind);
        if (!this.confirmations.some(({ id }) => id === item.id)) {
          this.confirmations.push({ action, id: item.id, title: item.title, when: describeTime(item) });
        }
        return { status: "Nothing has changed yet. The creator now sees a Yes button for this.", title: item.title };
      },
    });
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
    const clash = item.clash && {
      with: item.clash.withTitle,
      nextFreeTime: item.clash.freeSlot ? describeTime(item.clash.freeSlot) : "none",
    };
    return {
      name: this.nameFor(item),
      title: item.title,
      when: describeTime(item),
      ...(item.priority !== "normal" && { priority: item.priority }),
      ...(clash && { clash }),
    };
  }

  private nameFor({ id, kind }: ScheduleItem) {
    for (const [name, knownId] of this.names) if (knownId === id) return name;
    const name = `${kind}-${this.names.size + 1}`;
    this.names.set(name, id);
    return name;
  }

  private async find(name: string, kind: ScheduleItem["kind"]) {
    const id = this.names.get(name);
    const item = id && (await this.calendar.getSchedule()).find((one) => one.id === id);
    if (!item) throw new ToolError(`There is nothing named ${name}. Use list_schedule to see the names`);
    if (item.kind !== kind) throw new ToolError(`${name} is a ${item.kind}, and this tool only works with a ${kind}`);
    return item;
  }

  private checkFuture(startsAt: string) {
    if (new Date(startsAt) <= this.now) throw new ToolError(`That time has passed. It is now ${toIndiaDate(this.now)}`);
  }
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

function checkDates(from: string, to: string) {
  if (to < from) throw new ToolError("The last date must not be before the first");
  if (datesBetween(from, to).length > MAX_DAYS) throw new ToolError(`Use at most ${MAX_DAYS} days at a time`);
}

// Picks some items at even distances, so 4 shoots in a month are not on 4 days in a row.
function spreadOut<Item>(items: Item[], count: number) {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]);
}
