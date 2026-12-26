import type { CalendarEvent, UpcomingCall } from "@creatorapp/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "../../src/db/pool.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";
import { closeDb, resetDb } from "../helpers/db.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

async function signedIn(email = "creator@example.com") {
  const agent = newAgent();
  await register(agent, email);
  return agent;
}

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const shoot = () => ({ title: "Studio shoot", type: "shoot", startsAt: inHours(200), endsAt: inHours(202) });
const UNKNOWN_ID = "00000000-0000-7000-8000-000000000000";

describe("events routes", () => {
  it("needs a session", async () => {
    expect((await newAgent().get("/api/events")).status).toBe(401);
    expect((await newAgent().post("/api/events").send(shoot())).status).toBe(401);
    expect((await newAgent().put(`/api/events/${UNKNOWN_ID}`).send(shoot())).status).toBe(401);
    expect((await newAgent().delete(`/api/events/${UNKNOWN_ID}`)).status).toBe(401);
  });

  it("adds, changes and deletes an event", async () => {
    const agent = await signedIn();
    const added = await agent.post("/api/events").send(shoot());
    expect(added.status).toBe(201);
    const [event] = added.body.events;
    expect(event).toMatchObject({ title: "Studio shoot", type: "shoot", priority: "normal", movedFrom: null });

    const changed = await agent.put(`/api/events/${event.id}`).send({ ...shoot(), title: "Beach shoot", priority: "high" });
    expect(changed.status).toBe(200);
    expect(changed.body.events).toMatchObject([{ id: event.id, title: "Beach shoot", priority: "high" }]);
    expect((await agent.get("/api/events")).body).toEqual(changed.body);

    const deleted = await agent.delete(`/api/events/${event.id}`);
    expect(deleted.body).toEqual({ events: [], clashes: [] });
  });

  it("refuses wrong values", async () => {
    const agent = await signedIn();
    const wrong = [
      { title: " " },
      { title: "x".repeat(81) },
      { type: "party" },
      { priority: "urgent" },
      { startsAt: "tomorrow" },
      { endsAt: shoot().startsAt },
      { startsAt: inHours(-3), endsAt: inHours(-1) },
    ];
    for (const change of wrong) {
      const res = await agent.post("/api/events").send({ ...shoot(), ...change });
      expect([change, res.status, res.body.error?.code]).toEqual([change, 400, "VALIDATION_FAILED"]);
    }
    expect((await agent.delete("/api/events/not-an-id")).status).toBe(400);
  });

  it("one creator can't see, change, delete or move another's events", async () => {
    const owner = await signedIn("owner@example.com");
    const mine = (await owner.post("/api/events").send(shoot())).body;
    const other = await signedIn("other@example.com");
    const { id } = mine.events[0];
    expect((await other.get("/api/events")).body.events).toEqual([]);
    expect((await other.put(`/api/events/${id}`).send({ ...shoot(), title: "Mine now" })).status).toBe(404);
    expect((await other.delete(`/api/events/${id}`)).status).toBe(404);
    const over = await other.post("/api/events").send({ ...shoot(), priority: "high" });
    expect(over.body.clashes).toEqual([]);
    expect((await owner.get("/api/events")).body).toEqual(mine);
  });

  it("changing only the title keeps its place in the queue", async () => {
    const agent = await signedIn();
    const input = shoot();
    const first = (await agent.post("/api/events").send(input)).body.events[0];
    await agent.post("/api/events").send({ ...input, title: "Dentist" });
    const { clashes } = (await agent.put(`/api/events/${first.id}`).send({ ...input, title: "Renamed" })).body;
    expect(clashes).toMatchObject([{ title: "Dentist", withTitle: "Renamed" }]);
  });

  it("a high priority event moves a booked call, which then needs a new yes", async () => {
    const agent = await signedIn();
    const meera = (await agent.get("/api/bookings")).body.upcoming.find((c: UpcomingCall) => c.person.name === "Meera Iyer");
    const added = await agent
      .post("/api/events")
      .send({ ...shoot(), priority: "high", startsAt: meera.startsAt, endsAt: new Date(Date.parse(meera.startsAt) + 3_600_000) });
    expect(added.body.events[0].startsAt).toBe(meera.startsAt);

    const moved = (await agent.get("/api/bookings")).body.upcoming.find((c: UpcomingCall) => c.id === meera.id);
    expect(moved.newTimeToConfirm).toBe(true);
    expect(Date.parse(moved.startsAt)).toBeGreaterThanOrEqual(Date.parse(meera.startsAt) + 3_600_000);

    const other = await signedIn("other@example.com");
    expect((await other.post(`/api/bookings/${meera.id}/confirm-time`)).status).toBe(404);
    const confirmed = (await agent.post(`/api/bookings/${meera.id}/confirm-time`)).body.upcoming;
    expect(confirmed.find((c: UpcomingCall) => c.id === meera.id)).toEqual({ ...moved, newTimeToConfirm: false });
  });

  it("accepting a request over a high priority event moves the call too", async () => {
    const agent = await signedIn();
    const [priya] = (await agent.get("/api/bookings")).body.requests;
    const end = new Date(Date.parse(priya.startsAt) + 1_800_000);
    await agent.post("/api/events").send({ ...shoot(), priority: "high", startsAt: priya.startsAt, endsAt: end });
    const { upcoming } = (await agent.post(`/api/bookings/${priya.id}/accept`)).body;
    const call = upcoming.find((c: UpcomingCall) => c.id === priya.id);
    expect(call).toMatchObject({ newTimeToConfirm: true });
    expect(call.startsAt).not.toBe(priya.startsAt);
  });

  it("an unanswered clash is settled when the app opens, once even with two page loads", async () => {
    const agent = await signedIn();
    const input = shoot();
    await agent.post("/api/events").send(input);
    const { clashes } = (await agent.post("/api/events").send({ ...input, title: "Dentist" })).body;
    await query("UPDATE events SET time_set_at = time_set_at - interval '31 minutes'");

    await Promise.all([agent.get("/api/bookings"), agent.get("/api/events")]);
    const after = (await agent.get("/api/events")).body;
    expect(after.clashes).toEqual([]);
    const dentist = after.events.find((event: CalendarEvent) => event.title === "Dentist");
    expect(dentist).toMatchObject({ ...clashes[0].freeSlot, movedFrom: input.startsAt });
  });

  it("Reset demo deletes the events", async () => {
    const agent = await signedIn();
    await agent.post("/api/events").send(shoot());
    await agent.post("/api/bookings/reset-demo");
    expect((await agent.get("/api/events")).body).toEqual({ events: [], clashes: [] });
  });
});
