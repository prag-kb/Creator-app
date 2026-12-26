import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "../../src/db/pool.js";
import { closeDb, createUser, resetDb } from "../helpers/db.js";

let userId: string;

beforeEach(async () => {
  await resetDb();
  userId = await createUser();
});
afterAll(closeDb);

function addEvent(title: string, priority: string, endsAt = "2027-01-08T11:30:00Z") {
  return query<{ priority: string }>(
    `INSERT INTO events (creator_id, title, type, priority, starts_at, ends_at)
     VALUES ($1, $2, 'shoot', $3, '2027-01-08T09:30:00Z', $4) RETURNING priority`,
    [userId, title, priority, endsAt],
  );
}

describe("events table", () => {
  it("priority starts as normal", async () => {
    const [event] = await query<{ priority: string }>(
      `INSERT INTO events (creator_id, title, type, starts_at, ends_at)
       VALUES ($1, 'Studio shoot', 'shoot', '2027-01-08T09:30:00Z', '2027-01-08T11:30:00Z') RETURNING priority`,
      [userId],
    );
    expect(event!.priority).toBe("normal");
  });

  it("refuses an event that ends before it starts, and an unknown priority", async () => {
    await expect(addEvent("Backwards", "normal", "2027-01-08T09:00:00Z")).rejects.toThrow("events_end_after_start");
    await expect(addEvent("Urgent", "urgent")).rejects.toThrow("invalid input value for enum priority");
  });

  it("sorts high, normal, low", async () => {
    for (const priority of ["normal", "low", "high"]) await addEvent(priority, priority);
    const events = await query<{ title: string }>("SELECT title FROM events ORDER BY priority DESC");
    expect(events.map((event) => event.title)).toEqual(["high", "normal", "low"]);
  });

  it("deleting an account deletes its events", async () => {
    await addEvent("Studio shoot", "normal");
    await query("DELETE FROM users WHERE id = $1", [userId]);
    expect(await query("SELECT id FROM events")).toEqual([]);
  });
});
