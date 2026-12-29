import { AGENT_REQUESTS, type AgentRequest } from "@creatorapp/ai";
import { env } from "../src/config/env.js";
import { pool, query } from "../src/db/pool.js";
import { askAgent } from "../src/modules/agent/agent.service.js";
import { findAvailability } from "../src/modules/availability/availability.repository.js";
import { buildDefaultAvailability } from "../src/modules/availability/defaultAvailability.js";
import { eventsService } from "../src/modules/events/index.js";

const NEEDED = 13; // out of 15
const EMAIL = "quality-test@example.com";

// Scores the agent with the real model, which takes about 8 minutes: npm run agent:test -w api
// Only the requests with these words: npm run agent:test -w api -- dentist
// It uses the test database, so don't run it together with the API tests.
async function main(): Promise<void> {
  if (!env.DATABASE_URL.endsWith("_test")) throw new Error("This test only runs with the test database");

  const words = process.argv.slice(2).join(" ").toLowerCase();
  const requests = AGENT_REQUESTS.filter(({ message }) => message.toLowerCase().includes(words));
  console.log(`Agent with ${env.AI_MODEL}: is the calendar right afterwards?`);

  let right = 0;
  for (const request of requests) if (await runRequest(request)) right++;

  const needed = words ? requests.length : NEEDED;
  console.log(`${right} of ${requests.length} (needs ${needed})`);
  if (right < needed) process.exitCode = 1;
}

// Each request gets a new account, so one can't change the result of another.
async function runRequest(request: AgentRequest) {
  await query("DELETE FROM users WHERE email = $1", [EMAIL]); // left over when an earlier test was stopped
  const [user] = await query<{ id: string }>("INSERT INTO users (email) VALUES ($1) RETURNING id", [EMAIL]);
  const userId = user!.id;
  const now = new Date();
  try {
    for (const event of request.before?.(now) ?? []) await eventsService.add(userId, event);

    const answer = await askAgent(userId, { message: request.message });
    const { events } = await eventsService.getOverview(userId);
    const availability = (await findAvailability(userId)) ?? buildDefaultAvailability(now);

    const isRight = request.isRight({ events, availability, answer }, now);
    const [run] = await query<{ rounds: number; tokens: number }>("SELECT rounds, tokens FROM agent_runs WHERE creator_id = $1", [userId]);
    report(isRight, request.message, `${secondsSince(now)}s, ${run!.rounds} rounds, ${run!.tokens} tokens: ${answer.reply}`);
    if (!isRight) {
      for (const { title, startsAt, endsAt } of events) console.log(`         ${title}: ${startsAt} to ${endsAt}`);
    }
    return isRight;
  } catch (err) {
    // A failed request counts as wrong, and the test goes on.
    report(false, request.message, `${secondsSince(now)}s: ${err}`);
    return false;
  } finally {
    await query("DELETE FROM users WHERE id = $1", [userId]);
  }
}

function secondsSince(start: Date) {
  return Math.round((Date.now() - start.getTime()) / 1000);
}

function report(isRight: boolean, message: string, note: string) {
  console.log(`  ${isRight ? "right" : "WRONG"}  ${message}\n         ${note}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
