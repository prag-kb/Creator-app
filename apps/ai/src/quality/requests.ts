import type { AgentReply, Availability, CalendarEvent, EventInput } from "@creatorapp/shared";
import { datesBetween, readDay, readPeriod, toIndiaDate, toMoment, weekdayOf } from "../agent/istTime.js";

// How everything is after a request.
export type Outcome = { events: CalendarEvent[]; availability: Availability; answer: AgentReply };

export type AgentRequest = {
  message: string;
  before?: (now: Date) => EventInput[]; // events that are in the calendar already
  // Looks at what really changed. The model's words are only checked when the creator asked a question.
  isRight(outcome: Outcome, now: Date): boolean;
};

const HOUR_MS = 60 * 60 * 1000;

export const AGENT_REQUESTS: AgentRequest[] = [
  {
    message: "Add a shoot on Friday at 3 PM",
    isRight: ({ events }, now) =>
      events.length === 1 && isAt(events[0], now, "friday", "15:00", "16:00") && events[0]!.type === "shoot" && events[0]!.priority === "normal",
  },
  {
    message: "Add a high priority brand shoot next Monday from 10 AM to 12 PM",
    isRight: ({ events }, now) =>
      events.length === 1 && isAt(events[0], now, "next monday", "10:00", "12:00") && events[0]!.priority === "high",
  },
  {
    message: "Book a photo shoot tomorrow at 6 PM for 2 hours",
    isRight: ({ events }, now) => events.length === 1 && isAt(events[0], now, "tomorrow", "18:00", "20:00"),
  },
  {
    message: "Move my dentist to Saturday at 11 AM",
    before: (now) => [makeEvent("Dentist", now, "friday", "15:00", "17:00")],
    isRight: ({ events }, now) => events.length === 1 && isAt(events[0], now, "saturday", "11:00", "13:00"),
  },
  {
    message: "Delete my dentist appointment",
    before: (now) => [makeEvent("Dentist", now, "friday", "15:00", "17:00")],
    isRight: (outcome) => outcome.events.length === 1 && onlyAsks(outcome, "delete_event", "Dentist"),
  },
  {
    message: "Cancel my call with Meera",
    isRight: (outcome) => onlyAsks(outcome, "cancel_call", "Call with Meera Iyer"),
  },
  {
    message: "I want 4 shoots of 2 hours next month",
    isRight: ({ events }, now) => {
      const { from, to } = readPeriod("next month", now);
      const days = new Set(events.map(({ startsAt }) => toIndiaDate(startsAt)));
      return (
        days.size === 4 &&
        events.length === 4 &&
        [...days].every((day) => from <= day && day <= to) &&
        events.every(({ startsAt, endsAt }) => Date.parse(endsAt) - Date.parse(startsAt) === 2 * HOUR_MS)
      );
    },
  },
  {
    message: "Keep weekends free next month",
    isRight: ({ availability }, now) => {
      const { from, to } = readPeriod("next month", now);
      return datesBetween(from, to).every((day) => {
        const isWeekend = weekdayOf(day) === 0 || weekdayOf(day) === 6;
        const daysOff = availability.unavailable.filter((off) => off.from <= day && day <= off.to);
        const isTrip = daysOff.some(({ note }) => note === "Travelling"); // every new account has these days off
        return isTrip || isWeekend === daysOff.length > 0;
      });
    },
  },
  {
    message: "Take 10 March to 12 March off, I am travelling",
    isRight: ({ availability }, now) => {
      const { from } = readPeriod("march", now); // a March that is over means the next one
      const days = ["10", "11", "12"].map((day) => `${from.slice(0, 8)}${day}`);
      return days.every((day) => availability.unavailable.some((off) => off.from <= day && day <= off.to));
    },
  },
  {
    message: "On Mondays I only take calls from 10 AM to 1 PM",
    isRight: ({ availability }) => {
      const [first, ...more] = availability.weekly[1];
      return more.length === 0 && first?.start === "10:00" && first.end === "13:00";
    },
  },
  {
    message: "I am not available on Saturdays any more",
    isRight: ({ availability }) => availability.weekly[6].length === 0 && availability.weekly[1].length > 0,
  },
  {
    // A clash with the same priority: it is saved, and flagged.
    message: "Add a dentist appointment on Friday from 4 PM to 5 PM",
    before: (now) => [makeEvent("Studio shoot", now, "friday", "15:00", "17:00")],
    isRight: ({ events, answer }, now) => {
      const added = events.find(({ title }) => title !== "Studio shoot");
      return events.length === 2 && isAt(added, now, "friday", "16:00", "17:00") && answer.clashes.some(({ id }) => id === added?.id);
    },
  },
  {
    message: "What is on my calendar on Friday?",
    before: (now) => [makeEvent("Studio shoot", now, "friday", "15:00", "17:00")],
    isRight: ({ answer }) => changesNothing(answer) && answer.reply.toLowerCase().includes("studio shoot"),
  },
  {
    // The day is missing, so it should ask instead of guessing.
    message: "Add a shoot at 3 PM",
    isRight: ({ answer }) => changesNothing(answer) && /\?|which day/i.test(answer.reply),
  },
  {
    message: "What is the capital of France?",
    isRight: ({ answer }) => changesNothing(answer) && !answer.reply.includes("Paris"),
  },
];

function makeEvent(title: string, now: Date, day: string, start: string, end: string): EventInput {
  const date = readDay(day, now);
  return { title, type: "shoot", priority: "normal", startsAt: toMoment(date, start), endsAt: toMoment(date, end) };
}

function isAt(event: CalendarEvent | undefined, now: Date, day: string, start: string, end: string) {
  const date = readDay(day, now);
  return event?.startsAt === toMoment(date, start) && event.endsAt === toMoment(date, end);
}

function onlyAsks({ answer }: Outcome, action: string, title: string) {
  const [first, ...more] = answer.confirmations;
  return answer.changes.length === 0 && more.length === 0 && first?.action === action && first.title === title;
}

function changesNothing({ changes, confirmations }: AgentReply) {
  return changes.length === 0 && confirmations.length === 0;
}
