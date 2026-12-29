import { expect, it } from "vitest";
import { patternsFor } from "../src/agent/creatorWords.js";

const read = (message: string, isFollowUp = false) => patternsFor({ message, isFollowUp });

it("only allows the day the creator named", () => {
  const { day } = read("Move my Monday dentist to next Friday at 3 PM");
  expect(["monday", "next friday"].every((word) => day.test(word))).toBe(true);
  expect(["friday", "next monday", "2027-01-08", "unknown"].some((word) => day.test(word))).toBe(false);
});

it("only allows the period and weekdays the creator named", () => {
  const { period, weekday } = read("Keep weekends free next month");
  expect([period.test("next month"), period.test("january"), period.test("2027-01-01 to 2027-01-31")]).toEqual([true, false, false]);
  expect([weekday.test("weekend"), weekday.test("friday")]).toEqual([true, false]);
  expect(read("Block every Sunday in January").period.test("january")).toBe(true);
  expect(read("On Mondays I work").weekday.test("monday")).toBe(true);
});

it("allows everything when the words alone don't say it all", () => {
  for (const message of ["Block 5 January to 9 January", "Take the first week of May off", "I am away until Friday"]) {
    const { day, period, weekday } = read(message);
    expect([day.test("2027-01-05"), day.test("unknown"), day.test("friday")]).toEqual([true, true, true]);
    expect(period.test("2027-01-05 to 2027-01-09")).toBe(true);
    expect(weekday.test("sunday")).toBe(true);
  }
});

it("knows when no day or period was named", () => {
  const { day, period } = read("Add a shoot at 3 PM");
  expect([day.test("unknown"), day.test("today"), period.test("unknown"), period.test("this week")]).toEqual([true, false, true, false]);
  expect(read("Add a shoot next week").day.test("2027-01-05")).toBe(true);
  // In a follow-up, the day may be in the message before it.
  expect(read("at 3 PM", true).day.test("friday")).toBe(true);
});

it("knows that weekdays were named", () => {
  expect(read("I am not available on Sundays any more").namesWeekdays).toBe(true);
  expect(read("Take next week off").namesWeekdays).toBe(false);
});

it("only allows whole hours when the creator names no minutes", () => {
  const { time } = read("Book a shoot tomorrow at 6 PM for 2 hours");
  expect([time.test("18:00"), time.test("20:05"), time.test("25:00")]).toEqual([true, false, false]);
  expect(read("Doctor on Wednesday 11:30 to 12:15").time.test("12:15")).toBe(true);
  expect(read("A 45 minute call on Friday at 3 PM").time.test("15:45")).toBe(true);
});
