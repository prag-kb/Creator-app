import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { availabilitySchema, RECOMMENDED_RULES } from "@purplemerit/shared";
import { findAvailability, saveAvailability } from "../../src/modules/availability/availability.repository.js";
import { buildDefaultAvailability } from "../../src/modules/availability/defaultAvailability.js";
import { closeDb, createUser, resetDb } from "../helpers/db.js";

beforeEach(resetDb);
afterAll(closeDb);

describe("availability", () => {
  it("the default is Figma's hours, Travelling at +10..+13 days and the recommended rules", () => {
    const value = buildDefaultAvailability(new Date("2026-12-18T10:00:00.000Z"));
    expect(value.weekly[1]).toEqual([
      { start: "10:00", end: "13:00" },
      { start: "15:00", end: "18:00" },
    ]);
    expect(value.weekly[0]).toEqual([]);
    expect(value.unavailable).toEqual([{ id: "off-travelling", from: "2026-12-28", to: "2026-12-31", note: "Travelling" }]);
    expect(value.rules).toEqual(RECOMMENDED_RULES);
  });

  it("nothing is saved before the first save, and saving returns the same hours", async () => {
    const userId = await createUser();
    expect(await findAvailability(userId)).toBeNull();

    const value = buildDefaultAvailability(new Date());
    value.weekly[0] = [{ start: "09:00", end: "10:00" }];
    value.rules = { breakMin: 30, noticeHours: 2, bookAheadDays: 90 };
    await saveAvailability(userId, value);
    expect(await findAvailability(userId)).toEqual(value);
  });
});

describe("availabilitySchema", () => {
  const valid = () => buildDefaultAvailability(new Date("2026-12-19T10:00:00Z"));

  it("accepts the default availability", () => {
    expect(availabilitySchema.safeParse(valid()).success).toBe(true);
  });

  it("rejects touching ranges", () => {
    const value = valid();
    value.weekly[1] = [
      { start: "10:00", end: "13:00" },
      { start: "13:00", end: "15:00" },
    ];
    expect(availabilitySchema.safeParse(value).success).toBe(false);
  });

  it("rejects a range that doesn't end after it starts", () => {
    const value = valid();
    value.weekly[2] = [{ start: "12:00", end: "12:00" }];
    expect(availabilitySchema.safeParse(value).success).toBe(false);
  });

  it("rejects days off that end before they start", () => {
    const value = valid();
    value.unavailable = [{ id: "x", from: "2026-12-20", to: "2026-12-19", note: "" }];
    expect(availabilitySchema.safeParse(value).success).toBe(false);
  });

  it("accepts the dropdown choices and rejects any other rule value or time zone", () => {
    expect(availabilitySchema.safeParse({ ...valid(), rules: { ...RECOMMENDED_RULES, breakMin: 10 } }).success).toBe(true);
    expect(availabilitySchema.safeParse({ ...valid(), rules: { ...RECOMMENDED_RULES, breakMin: 11 } }).success).toBe(false);
    expect(availabilitySchema.safeParse({ ...valid(), timeZone: "UTC" }).success).toBe(false);
  });
});
