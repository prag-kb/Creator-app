import type { AgentReply, CalendarEvent } from "@creatorapp/shared";
import { expect, it } from "vitest";
import { AGENT_REQUESTS, type Outcome } from "../src/quality/requests.js";

const NOW = new Date("2026-12-28T10:00:00.000Z"); // a Monday
const shoot: CalendarEvent = {
  id: "1",
  title: "Shoot",
  type: "shoot",
  priority: "normal",
  startsAt: "2027-01-01T09:30:00.000Z", // Friday, 15:00 in India
  endsAt: "2027-01-01T10:30:00.000Z",
  movedFrom: null,
};
const answer: AgentReply = { requestId: "1", reply: "", changes: [], clashes: [], confirmations: [] };

function isRight(message: string, outcome: Partial<Outcome>) {
  const request = AGENT_REQUESTS.find((one) => one.message === message)!;
  return request.isRight({ events: [], answer, ...outcome } as Outcome, NOW);
}

// If these checks were too easy, a bad model would get a good score.
it("accepts the right calendar and refuses a wrong one", () => {
  const add = "Add a shoot on Friday at 3 PM";
  expect(isRight(add, { events: [shoot] })).toBe(true);
  expect(isRight(add, { events: [] })).toBe(false);
  expect(isRight(add, { events: [shoot, shoot] })).toBe(false);
  expect(isRight(add, { events: [{ ...shoot, priority: "high" }] })).toBe(false);
  expect(isRight(add, { events: [{ ...shoot, startsAt: "2027-01-08T09:30:00.000Z" }] })).toBe(false);
});

it("a delete must only ask, and a missing day must not be guessed", () => {
  const { startsAt, endsAt } = shoot;
  const confirmation = { action: "delete_event" as const, id: "1", title: "Dentist", startsAt, endsAt };
  const remove = "Delete my dentist appointment";
  expect(isRight(remove, { events: [shoot], answer: { ...answer, confirmations: [confirmation] } })).toBe(true);
  expect(isRight(remove, { events: [], answer: { ...answer, confirmations: [confirmation] } })).toBe(false);
  expect(isRight(remove, { events: [shoot] })).toBe(false);

  const change = { kind: "event" as const, title: "Shoot", before: null, after: { startsAt, endsAt } };
  expect(isRight("Add a shoot at 3 PM", { answer: { ...answer, reply: "Which day?" } })).toBe(true);
  expect(isRight("Add a shoot at 3 PM", { answer: { ...answer, reply: "Which day?", changes: [change] } })).toBe(false);
});
