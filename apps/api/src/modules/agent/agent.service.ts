import { CalendarAgent, CalendarToolbox, type AgentResult } from "@creatorapp/ai";
import { AGENT_REQUESTS_PER_DAY, type AgentChange, type AgentMessage, type AgentReply } from "@creatorapp/shared";
import { AppError } from "../../lib/AppError.js";
import { llm } from "../../lib/llm.js";
import { eventsService } from "../events/index.js";
import { AVAILABILITY_TITLE, findActions, type Action } from "./actions.repository.js";
import { createCreatorCalendar } from "./creatorCalendar.js";
import { finishRun, startRun } from "./runs.repository.js";

const agent = new CalendarAgent(llm);

export async function askAgent(userId: string, { message, previous }: AgentMessage): Promise<AgentReply> {
  const requestId = await startRun(userId, AGENT_REQUESTS_PER_DAY);
  if (!requestId) {
    throw new AppError(429, "DAILY_LIMIT", `You have used your ${AGENT_REQUESTS_PER_DAY} requests for today. Please try again tomorrow.`);
  }

  const toolbox = new CalendarToolbox(createCreatorCalendar(userId, requestId), new Date(), {
    message,
    isFollowUp: previous !== undefined,
  });
  let result: AgentResult;
  try {
    result = await agent.run(message, toolbox, previous);
  } catch (err) {
    await finishRun(requestId, "failed");
    throw err;
  }
  await finishRun(requestId, result.isFinished ? "finished" : "stopped", result.rounds, result.tokens);

  const actions = await findActions(userId, requestId);
  const { clashes } = await eventsService.getOverview(userId);
  return {
    requestId,
    reply: result.reply,
    changes: summarize(actions),
    clashes: clashes.filter(({ id }) => actions.some(({ itemId }) => itemId === id)),
    confirmations: toolbox.confirmations,
  };
}

// One line for each item, from how it was at the start to how it is at the end.
function summarize(actions: Action[]): AgentChange[] {
  const changes = new Map<string, AgentChange>();
  for (const { kind, itemId, before, after } of actions) {
    const first = changes.get(itemId);
    changes.set(itemId, {
      kind,
      title: "title" in after ? String(after.title) : AVAILABILITY_TITLE,
      before: first ? first.before : toTimes(before),
      after: toTimes(after),
    });
  }
  return [...changes.values()];
}

function toTimes(state: object | null) {
  if (!state || !("starts_at" in state) || !("ends_at" in state)) return null;
  return {
    startsAt: new Date(String(state.starts_at)).toISOString(),
    endsAt: new Date(String(state.ends_at)).toISOString(),
  };
}
