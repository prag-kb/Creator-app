import { z } from "zod";
import type { ChatMessage, LlmClient } from "../model/LlmClient.js";
import { ModelUnavailableError, WrongFormatError } from "../model/postJson.js";
import type { CalendarToolbox } from "./CalendarToolbox.js";
import { describeTools } from "./describeTools.js";
import { readDay, toIndiaDate, toIndiaTime, toMoment, WEEKDAYS, weekdayOf } from "./istTime.js";
import type { Tool } from "./Tool.js";

export type AgentTurn = { message: string; reply: string };

export type AgentResult = {
  reply: string;
  rounds: number;
  tokens: number;
  // False when it had to stop early. What it changed until then is saved.
  isFinished: boolean;
};

const MAX_ROUNDS = 8;
const MAX_TIME_MS = 110_000; // no new round after this, so a request always ends
const DAY_MS = 24 * 60 * 60 * 1000;

const STOPPED = "I had to stop before I was finished. Below is what I changed, if anything. You can undo it, or ask me again.";

const RULES = `You are the calendar assistant of a creator. Each time, you choose one step: use a tool, or use "answer" to finish.
You see the result of each step before you choose the next one.
Rules:
- When the request is clear, do it right away. Do not ask for permission.
- For DAY, copy the word of the creator: today, tomorrow, friday, next friday. Use YYYY-MM-DD only when the creator gives a date or a period.
- If the creator gives no title, use a short one, such as "Shoot".
- To move or cancel something, use its title as the name. You do not have to list the schedule first.
- Do not repeat a step. When everything the creator asked for is done, use "answer".
- "answer" is one to three short sentences in plain English, for the creator. Say only what the results show. Mention clashes and anything that moved. Never write names such as "event-1".
- If something important is missing, such as the day, use "answer" to ask for it.
- If the request is not about the calendar, use "answer" to say that you only help with the calendar.`;

// The agent loop: the model chooses a step, our code runs it, and the model sees the result.
export class CalendarAgent {
  constructor(private llm: LlmClient) {}

  async run(message: string, toolbox: CalendarToolbox, previous?: AgentTurn, now = new Date()): Promise<AgentResult> {
    const instructions = `${RULES}\n\nTools:\n${describeTools(toolbox.tools)}\n\n${describeDays(now)}`;
    let stepSchema = makeStepSchema(toolbox.tools);
    const stopAt = Date.now() + MAX_TIME_MS;
    const done = new Set<string>();
    let tokens = 0;
    let rounds = 0;

    // The conversation with the model. We only add to the end, so it doesn't have to read the start again.
    const earlier: ChatMessage[] = previous
      ? [{ role: "user", content: previous.message }, { role: "assistant", content: previous.reply }]
      : [];
    let next = message;

    while (rounds < MAX_ROUNDS && Date.now() < stopAt) {
      rounds++;
      let step: Step;
      let written = "";
      try {
        step = await this.llm.ask({ instructions, earlier: [...earlier], message: next }, stepSchema, (reply) => {
          written = reply.text;
          tokens += reply.tokens;
        });
      } catch (err) {
        if (err instanceof WrongFormatError) {
          earlier.push({ role: "user", content: next }, { role: "assistant", content: written });
          next = `This step could not be used. ${err.message}`;
          continue;
        }
        // Something may be saved already, so the creator has to hear about it.
        if (err instanceof ModelUnavailableError && done.size > 0) break;
        throw err;
      }

      if (step.tool === "answer") return { reply: String(step.input.text), rounds, tokens, isFinished: true };

      earlier.push({ role: "user", content: next }, { role: "assistant", content: written });
      const key = JSON.stringify(step);
      if (done.has(key)) {
        // Small models sometimes repeat a finished step. It doesn't run again, and now the model can only answer.
        stepSchema = makeStepSchema([]);
        next = "Every step is done. Use answer to tell the creator the result.";
        continue;
      }
      done.add(key);
      next = `Result: ${JSON.stringify(await toolbox.run(step.tool, step.input))}`;
    }
    return { reply: STOPPED, rounds, tokens, isFinished: false };
  }
}

type Step = { tool: string; input: Record<string, unknown> };

// The model can only write one of these shapes: a tool with its input, or the final answer.
function makeStepSchema(tools: Tool[]) {
  const answer = z.object({ tool: z.literal("answer"), input: z.object({ text: z.string().trim().min(1) }) });
  const steps = tools.map(({ name, input }) => z.object({ tool: z.literal(name), input }));
  return z.discriminatedUnion("tool", [answer, ...steps]) as unknown as z.ZodType<Step>;
}

// Next week runs from Monday to Sunday.
function describeDays(now: Date) {
  const today = toIndiaDate(now);
  const monday = readDay("monday", now);
  const sunday = toIndiaDate(new Date(Date.parse(toMoment(monday, "12:00")) + 6 * DAY_MS));
  return `Now it is ${WEEKDAYS[weekdayOf(today)]} ${today}, ${toIndiaTime(now)}. Next week is ${monday} to ${sunday}.`;
}
