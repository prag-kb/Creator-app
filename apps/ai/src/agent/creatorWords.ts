import { MONTHS, WEEKDAYS } from "./istTime.js";

export type CreatorRequest = {
  message: string;
  isFollowUp: boolean; // then the day may be in the message before it
};

// The patterns for what the model may write as a day, a period, a weekday or a time. namesWeekdays is null when we don't know.
// They are simple because Ollama uses them to steer the model while it writes.
export type WordPatterns = { day: RegExp; period: RegExp; weekday: RegExp; time: RegExp; namesWeekdays: boolean | null };

const weekdayNames = WEEKDAYS.join("|");
const DATE = "[0-9]{4}-[0-9]{2}-[0-9]{2}";
const DAY = `today|tomorrow|(next )?(${weekdayNames})`;
const PERIOD = `(this|next) (weekend|week|month)|${MONTHS.join("|")}|${DAY}`;
const WEEKDAY = `${weekdayNames}|weekend|weekday`;

const HOUR = "([01][0-9]|2[0-3])";

const EVERYTHING: WordPatterns = {
  day: exactly(`${DAY}|${DATE}|unknown`),
  period: exactly(`${PERIOD}|${DATE} to ${DATE}|${DATE}|unknown`),
  weekday: exactly(WEEKDAY),
  time: exactly(`${HOUR}:[0-5][05]`),
  namesWeekdays: null,
};

// Such as "10:30", "1030", "half past ten" or "45 minutes". Without one of these, times are whole hours.
const HAS_MINUTES = /\d[:.]\d|\d{3,4}|\b(half|quarter|min|mins|minute|minutes)\b|\d ?m/;

// Such as "5 January", "the 5th", "the first week of May" or "until Friday". The words alone don't say it all then.
const NEEDS_MORE = new RegExp(
  [
    "\\d(st|nd|rd|th)\\b",
    "\\d[-/]\\d",
    `\\d ?(${MONTHS.join("|")})`,
    `(${MONTHS.join("|")}) \\d`,
    "\\b(first|second|third|last|until|till|through|between|except|before|after|rest|days|weeks|tonight)\\b",
  ].join("|"),
);

// When the creator writes "friday", the model can only write "friday", and when there is no day, only "unknown".
// A small model often writes another day otherwise.
export function patternsFor(request?: CreatorRequest): WordPatterns {
  const text = request?.message.toLowerCase() ?? "";
  if (!request) return EVERYTHING;
  const time = HAS_MINUTES.test(text) || request.isFollowUp ? EVERYTHING.time : exactly(`${HOUR}:00`);

  const days = findWords(text, DAY);
  const periods = findWords(text, PERIOD);
  const weekdays = findWords(text, WEEKDAY, "s?");
  const namesWeekdays = weekdays.length > 0 || (request.isFollowUp ? null : false);
  if (NEEDS_MORE.test(text)) return { ...EVERYTHING, time, namesWeekdays };

  const isUnclear = request.isFollowUp || periods.length > 0; // "a shoot next week" has no day, but it isn't unknown either
  return {
    day: days.length > 0 ? exactly(days.join("|")) : isUnclear ? EVERYTHING.day : exactly("unknown"),
    period: periods.length > 0 ? exactly(periods.join("|")) : request.isFollowUp ? EVERYTHING.period : exactly("unknown"),
    weekday: weekdays.length > 0 ? exactly(weekdays.join("|")) : EVERYTHING.weekday,
    time,
    namesWeekdays,
  };
}

function exactly(words: string) {
  return new RegExp(`^(${words})$`);
}

function findWords(text: string, words: string, ending = "") {
  const matches = text.matchAll(new RegExp(`\\b(${words})${ending}\\b`, "g"));
  return [...new Set([...matches].map((match) => match[1]!))];
}
