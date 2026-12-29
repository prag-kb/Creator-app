import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CalendarToolbox } from "@creatorapp/ai";
import { istDateString } from "../../src/lib/istTime.js";
import { createCreatorCalendar } from "../../src/modules/agent/creatorCalendar.js";
import { eventsService } from "../../src/modules/events/index.js";
import { closeDb, createUser, resetDb } from "../helpers/db.js";

let userId: string;
beforeEach(async () => {
  await resetDb();
  userId = await createUser();
});
afterAll(closeDb);

const day = istDateString(new Date(), 20);
const shoot = { title: "Studio shoot", type: "shoot", date: day, start: "10:00", end: "12:00" };
const toolboxFor = (id: string) => new CalendarToolbox(createCreatorCalendar(id, crypto.randomUUID()));

describe("the agent's tools with the real calendar", () => {
  it("follows the same clash rules as the form", async () => {
    const toolbox = toolboxFor(userId);
    expect(await toolbox.run("create_event", shoot)).toMatchObject({ saved: [{ title: "Studio shoot" }], clashes: [] });

    // The same priority: it is saved, and waits for an answer.
    expect(await toolbox.run("create_event", { ...shoot, title: "Dentist" })).toMatchObject({
      saved: [{ title: "Dentist", clash: expect.stringMatching(new RegExp(`Clashes with Studio shoot.*${day}, 12:30 PM to 2:30 PM`)) }],
    });

    // A higher priority keeps the time, and both others move at once.
    const result = await toolbox.run("create_event", { ...shoot, title: "Brand shoot", priority: "high" });
    expect(result).toMatchObject({ saved: [{ title: "Brand shoot", when: expect.stringContaining("10:00 AM to 12:00 PM") }], clashes: [] });
    expect((result as { moved: unknown[] }).moved).toHaveLength(2);
  });

  it("finds free times around events, and none on a day off", async () => {
    const toolbox = toolboxFor(userId);
    await toolbox.run("create_event", shoot);
    const find = (minutes: number) => toolbox.run("find_free_times", { period: day, minutes });
    expect(await find(60)).toMatchObject([{ start: "08:00", end: "10:00" }, { start: "12:00", end: "21:00" }]);
    expect(await find(180)).toMatchObject([{ start: "12:00", end: "21:00" }]);

    await toolbox.run("block_days", { period: day, weekdays: [] });
    expect(await find(60)).toEqual([]);
  });

  it("lists the demo calls and requests of this creator", async () => {
    const schedule = await toolboxFor(userId).run("list_schedule", { period: `${istDateString(new Date())} to ${day}` });
    const titles = (schedule as { title: string }[]).map((item) => item.title);
    expect(titles).toContain("Call with Meera Iyer");
    expect(titles).toContain("Request from Priya Sharma");
  });

  it("can't see or move another creator's event", async () => {
    const otherId = await createUser("other@example.com");
    await toolboxFor(otherId).run("create_event", shoot);
    const [event] = (await eventsService.getOverview(otherId)).events;

    const toolbox = toolboxFor(userId);
    const schedule = await toolbox.run("list_schedule", { period: day });
    expect(schedule).toEqual([]);
    for (const name of ["event-1", event!.id, "Studio shoot"]) {
      expect(await toolbox.run("move_event", { name, date: day, start: "15:00" })).toHaveProperty("error");
      expect(await toolbox.run("cancel", { name })).toHaveProperty("error");
    }
    await expect(createCreatorCalendar(userId, crypto.randomUUID()).moveEvent(event!.id, event!.startsAt, event!.endsAt)).rejects.toThrow("gone");
    expect((await eventsService.getOverview(otherId)).events).toEqual([event]);
  });
});
