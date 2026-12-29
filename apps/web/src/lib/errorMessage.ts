import { AGENT_REQUESTS_PER_DAY } from "@creatorapp/shared";

// The API sends back a short code. This turns it into words for the user.
const messages: Record<string, string> = {
  VALIDATION_FAILED: "Please check what you typed.",
  INCORRECT_PASSWORD: "Incorrect password. Please try again.",
  RATE_LIMITED: "Too many tries. Please wait a minute.",
  DAILY_LIMIT: `You have used your ${AGENT_REQUESTS_PER_DAY} calendar requests for today. Please try again tomorrow.`,
  AI_UNAVAILABLE: "The assistant can't answer right now. Please try again later.",
  UNAUTHENTICATED: "Please sign in again.",
};

export function errorMessage(error: unknown) {
  // fetch throws a TypeError when it can't reach the server.
  if (error instanceof TypeError) return "Can't connect. Check your internet and try again.";

  const code = (error as Error).message;
  return messages[code] ?? "Something went wrong. Please try again.";
}
