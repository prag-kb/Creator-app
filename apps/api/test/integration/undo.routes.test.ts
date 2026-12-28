import { CalendarToolbox } from "@creatorapp/ai";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { query } from "../../src/db/pool.js";
import { istDateString } from "../../src/lib/istTime.js";
import { createCreatorCalendar } from "../../src/modules/agent/creatorCalendar.js";
import { eventsService } from "../../src/modules/events/index.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";
import { freezeClock, moveClock } from "../helpers/clock.js";
import { closeDb, resetDb } from "../helpers/db.js";

const MINUTE_MS = 60_000;
const day = istDateString(new Date(), 20);
const laterDay = istDateString(new Date(), 22);
const shoot = { title: "Studio shoot", type: "shoot", date: day, start: "10:00", end: "12:00" };

let agent: ReturnType<typeof newAgent>;
let userId: string;
beforeEach(async () => {
  await resetDb();
  resetLimiters();
  agent = newAgent();
  userId = await signUp(agent, "creator@example.com");
});
afterEach(() => vi.useRealTimers());
afterAll(closeDb);

async function signUp(who: ReturnType<typeof newAgent>, email: string) {
  await register(who, email);
  const [user] = await query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email]);
  return user!.id;
}

// One message to the agent: its tools, and the id that Undo needs.
function newRequest() {
  const id = crypto.randomUUID();
  const toolbox = new CalendarToolbox(createCreatorCalendar(userId, id), new Date());
  const run = async (name: string, input: object) => {
    const result = await toolbox.run(name, input);
    expect(result).not.toHaveProperty("error");
    return result;
  };
  return { id, run };
}
const undo = (id: string, who = agent) => who.post(`/api/agent/requests/${id}/undo`);
const calendar = () => query("SELECT * FROM events ORDER BY id");
const findEvent = async (title: string) =>
  (await eventsService.getOverview(userId)).events.find((event) => event.title === title)!;
const edit = async (title: string, change: object) => {
  const { type, priority, startsAt, endsAt, id } = await findEvent(title);
  const res = await agent.put(`/api/events/${id}`).send({ title, type, priority, startsAt, endsAt, ...change });
  expect(res.status).toBe(200);
};

// An accepted 30-minute call at 10:00 on the day of the shoot.
async function addCall() {
  const [call] = await query<{ id: string }>(
    `INSERT INTO bookings (creator_id, booker, person_name, person_handle, history, fan_since, mode, duration_min, price,
                           starts_at, requested_at, message, full_message, status)
     VALUES ($1, 'fan', 'Test Fan', '@fan', '-', '-', 'video', 30, 100, $2, now(), '-', '-', 'accepted') RETURNING id`,
    [userId, `${day}T10:00:00+05:30`],
  );
  return call!.id;
}
const findCall = async (id: string) =>
  (await query(`SELECT starts_at, new_time_to_confirm, status FROM bookings WHERE id = $1`, [id]))[0];

describe("undo", () => {
  it("reverses everything one request changed, and nothing from another request", async () => {
    const first = newRequest();
    await first.run("create_event", shoot);
    const before = await calendar();

    const second = newRequest();
    await second.run("plan_events", { title: "Reel", type: "shoot", count: 4, minutes: 60, from: day, to: istDateString(new Date(), 30) });
    await second.run("list_schedule", { from: day, to: day });
    await second.run("move_event", { name: "event-1", date: laterDay, start: "15:00" });
    await second.run("move_event", { name: "event-1", date: laterDay, start: "18:00" });
    expect(await calendar()).toHaveLength(5);

    const res = await undo(second.id);
    expect([res.status, res.body]).toEqual([200, { leftAlone: [] }]);
    expect(await calendar()).toEqual(before);

    await undo(first.id);
    expect(await calendar()).toEqual([]);
  });

  it("puts back an event and a call that had to move", async () => {
    await newRequest().run("create_event", { ...shoot, start: "10:30" });
    const callId = await addCall();
    const before = [await calendar(), await findCall(callId)];

    const request = newRequest();
    const result = await request.run("create_event", { ...shoot, title: "Brand shoot", priority: "high" });
    expect((result as { moved: unknown[] }).moved).toHaveLength(2);
    expect(await findCall(callId)).toMatchObject({ new_time_to_confirm: true });

    expect((await undo(request.id)).body).toEqual({ leftAlone: [] });
    expect([await calendar(), await findCall(callId)]).toEqual(before);
  });

  it("leaves a call alone once its new time is confirmed", async () => {
    const callId = await addCall();
    const request = newRequest();
    await request.run("create_event", { ...shoot, priority: "high" });
    expect((await agent.post(`/api/bookings/${callId}/confirm-time`)).status).toBe(200);
    const confirmed = await findCall(callId);

    expect((await undo(request.id)).body).toEqual({ leftAlone: [{ title: "Call with Test Fan", reason: "changed" }] });
    expect(await findCall(callId)).toEqual(confirmed);
    expect(await calendar()).toEqual([]);
  });

  it("leaves events alone that the creator edited or deleted", async () => {
    const request = newRequest();
    await request.run("create_event", shoot);
    await request.run("create_event", { ...shoot, title: "Dentist", date: laterDay });
    await request.run("create_event", { ...shoot, title: "Reel", date: laterDay, start: "15:00", end: "16:00" });
    await edit("Studio shoot", { priority: "high" });
    await agent.delete(`/api/events/${(await findEvent("Reel")).id}`);

    const { leftAlone } = (await undo(request.id)).body;
    expect(leftAlone).toHaveLength(2);
    expect(leftAlone).toEqual(
      expect.arrayContaining([{ title: "Studio shoot", reason: "changed" }, { title: "Reel", reason: "changed" }]),
    );
    expect(await calendar()).toMatchObject([{ title: "Studio shoot", priority: "high" }]);
  });

  it("still works after an unanswered clash moved the event", async () => {
    await newRequest().run("create_event", shoot);
    await newRequest().run("create_event", { ...shoot, title: "Dentist", date: laterDay });
    const before = await calendar();

    const request = newRequest();
    const names = (await request.run("list_schedule", { from: laterDay, to: laterDay })) as { name: string }[];
    await request.run("move_event", { name: names[0]!.name, date: day, start: "10:00" });

    freezeClock();
    moveClock(31 * MINUTE_MS);
    expect((await findEvent("Dentist")).movedFrom).not.toBeNull();

    expect((await undo(request.id)).body).toEqual({ leftAlone: [] });
    expect(await calendar()).toEqual(before);
  });

  it("does not move an event back to a time that is over", async () => {
    await newRequest().run("create_event", shoot);
    const request = newRequest();
    await request.run("list_schedule", { from: day, to: day });
    await request.run("move_event", { name: "event-1", date: laterDay, start: "10:00" });
    const moved = await calendar();

    await query("UPDATE agent_actions SET before = before || '{\"ends_at\": \"2020-01-01T00:00:00Z\"}' WHERE request_id = $1", [request.id]);
    expect((await undo(request.id)).body).toEqual({ leftAlone: [{ title: "Studio shoot", reason: "past" }] });
    expect(await calendar()).toEqual(moved);
  });

  it("puts back the weekly hours and days off, unless the creator changed them", async () => {
    const hours = async () => (await agent.get("/api/availability")).body;
    const defaults = await hours();
    const first = newRequest();
    await first.run("block_days", { from: day, to: day });
    const afterFirst = await hours();
    const second = newRequest();
    await second.run("set_weekly_hours", { weekdays: ["monday"], ranges: [] });

    await undo(second.id);
    expect(await hours()).toEqual(afterFirst);
    await undo(first.id);
    expect(await hours()).toEqual(defaults);
    expect(await query("SELECT * FROM availability")).toEqual([]);

    const third = newRequest();
    await third.run("block_days", { from: day, to: day });
    const mine = { ...(await hours()), unavailable: [] };
    await agent.put("/api/availability").send(mine);
    expect((await undo(third.id)).body.leftAlone).toEqual([{ title: "Your weekly hours and days off", reason: "changed" }]);
    expect(await hours()).toEqual(mine);
  });

  it("works once, and only for the owner", async () => {
    const request = newRequest();
    await request.run("create_event", shoot);
    const other = newAgent();
    await signUp(other, "other@example.com");

    expect((await undo(request.id, newAgent())).status).toBe(401);
    expect((await undo(request.id, other)).status).toBe(404);
    expect((await undo("not-an-id")).status).toBe(400);
    expect(await calendar()).toHaveLength(1);

    const presses = await Promise.all([undo(request.id), undo(request.id)]);
    expect(presses.map((res) => res.status).sort()).toEqual([200, 404]);
    expect(await calendar()).toEqual([]);
  });
});
