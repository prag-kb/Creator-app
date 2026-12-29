import { beforeEach, expect, it } from "vitest";
import { z } from "zod";
import { CalendarAgent } from "../src/agent/CalendarAgent.js";
import type { CalendarToolbox } from "../src/agent/CalendarToolbox.js";
import { describeTools } from "../src/agent/describeTools.js";
import { readDay, readPeriod } from "../src/agent/istTime.js";
import { defineTool } from "../src/agent/Tool.js";
import type { LlmClient, ModelReply, Prompt } from "../src/model/LlmClient.js";
import { ModelUnavailableError, WrongFormatError } from "../src/model/postJson.js";

const NOW = new Date("2026-12-28T10:00:00.000Z"); // a Monday, 15:30 in India
const add = (title: string) => ({ tool: "add", input: { title } });
const answer = (text: string) => ({ tool: "answer", input: { text } });

// Takes the steps we choose, one after the other. An error in the list is thrown.
class FakeLlm implements LlmClient {
  prompts: Prompt[] = [];
  constructor(private steps: unknown[]) {}

  async ask<Answer>(prompt: Prompt, schema: z.ZodType<Answer>, onReply?: (reply: ModelReply) => void) {
    this.prompts.push(prompt);
    const step = this.steps[this.prompts.length - 1];
    if (step instanceof Error) throw step;
    onReply?.({ text: JSON.stringify(step), tokens: 100 });
    return schema.parse(step);
  }
}

let added: string[];
let toolbox: CalendarToolbox;
beforeEach(() => {
  added = [];
  toolbox = {
    tools: [
      defineTool({ name: "add", description: "Adds one", input: z.object({ title: z.string() }), run: async () => null }),
    ],
    run: async (_name: string, input: { title: string }) => {
      added.push(input.title);
      return { saved: input.title };
    },
  } as unknown as CalendarToolbox;
});

function runWith(steps: unknown[], previous?: { message: string; reply: string }) {
  const llm = new FakeLlm(steps);
  return { llm, result: new CalendarAgent(llm).run("Add a shoot", toolbox, previous, NOW) };
}

it("runs a tool, shows the model the result, and returns its answer", async () => {
  const { llm, result } = runWith([add("Shoot"), answer("I added it.")]);
  expect(await result).toEqual({ reply: "I added it.", rounds: 2, tokens: 200, isFinished: true });
  expect(added).toEqual(["Shoot"]);
  expect(llm.prompts[0]!.instructions).toContain("add(title) - Adds one");
  expect(llm.prompts[0]!.instructions).toContain("Now it is monday 2026-12-28, 15:30.");
  expect(llm.prompts[1]!.message).toBe('Result: {"saved":"Shoot"}');
  expect(llm.prompts[1]!.earlier).toEqual([
    { role: "user", content: "Add a shoot" },
    { role: "assistant", content: JSON.stringify(add("Shoot")) },
  ]);
});

it("does not run the same step twice, and then only accepts an answer", async () => {
  expect(await runWith([add("Shoot"), add("Shoot"), answer("Done.")]).result).toMatchObject({ reply: "Done.", rounds: 3 });
  expect(added).toEqual(["Shoot"]);
  await expect(runWith([add("Shoot"), add("Shoot"), add("Other")]).result).rejects.toThrow();
});

it("lets the model correct a step in the wrong format", async () => {
  const { llm, result } = runWith([new WrongFormatError("title is missing"), add("Shoot"), answer("Done.")]);
  expect(await result).toMatchObject({ reply: "Done.", rounds: 3 });
  expect(llm.prompts[1]!.message).toContain("title is missing");
});

it("stops after 8 rounds", async () => {
  const steps = Array.from({ length: 20 }, (_, i) => add(`Shoot ${i}`));
  expect(await runWith(steps).result).toMatchObject({ rounds: 8, isFinished: false });
  expect(added).toHaveLength(8);
});

it("tells the creator when the model fails after a change, and fails when nothing was done", async () => {
  const off = new ModelUnavailableError("off");
  expect(await runWith([add("Shoot"), off]).result).toMatchObject({ isFinished: false, reply: expect.stringContaining("undo") });
  await expect(runWith([off]).result).rejects.toThrow(off);
});

it("gives the previous message and reply to the model", async () => {
  const { llm, result } = runWith([answer("Ok.")], { message: "Add a shoot", reply: "Which day?" });
  await result;
  expect(llm.prompts[0]!.earlier).toEqual([
    { role: "user", content: "Add a shoot" },
    { role: "assistant", content: "Which day?" },
  ]);
});

it("describes a tool in one line", () => {
  const input = z.object({
    days: z.array(z.enum(["monday", "friday"])).optional(),
    ranges: z.array(z.object({ start: z.string().describe("HH:MM") })),
    count: z.int(),
  });
  expect(describeTools([defineTool({ name: "plan", description: "Plans", input, run: async () => null })])).toBe(
    "plan(days?: list of monday|friday, ranges: list of {start: HH:MM}, count: number) - Plans",
  );
});

it("works out the date for a word", () => {
  const read = (word: string) => readDay(word, NOW); // Monday 28 December
  expect(["today", "tomorrow", "tuesday", "friday", "monday", "next tuesday", "2027-02-03"].map(read)).toEqual([
    "2026-12-28", "2026-12-29", "2026-12-29", "2027-01-01", "2027-01-04", "2027-01-05", "2027-02-03",
  ]);
  // Late on Sunday evening in London it is already Monday in India.
  expect(readDay("tuesday", new Date("2026-12-27T20:00:00Z"))).toBe("2026-12-29");
});

it("corrects a year that is clearly wrong", () => {
  expect(readDay("2026-01-05", NOW)).toBe("2027-01-05");
  expect(readDay("2025-12-30", NOW)).toBe("2026-12-30");
  expect(readDay("2026-12-20", NOW)).toBe("2026-12-20"); // last week stays, and the tool says that it is over
  expect(readPeriod("2026-01-05 to 2026-01-09", NOW)).toEqual({ from: "2027-01-05", to: "2027-01-09" });
  expect(readPeriod("2026-12-30 to 2026-01-02", NOW)).toEqual({ from: "2026-12-30", to: "2027-01-02" });
});

it("works out the dates for a period", () => {
  const read = (words: string, now = NOW) => Object.values(readPeriod(words, now)).join(" ");
  expect(read("friday")).toBe("2027-01-01 2027-01-01");
  expect(read("this week")).toBe("2026-12-28 2027-01-03");
  expect(read("next week")).toBe("2027-01-04 2027-01-10");
  expect(read("this weekend")).toBe("2027-01-02 2027-01-03");
  expect(read("next weekend")).toBe("2027-01-09 2027-01-10");
  expect(read("this month")).toBe("2026-12-28 2026-12-31");
  expect(read("next month")).toBe("2027-01-01 2027-01-31");
  expect(read("february")).toBe("2027-02-01 2027-02-28");
  expect(read("december")).toBe("2026-12-28 2026-12-31");
  expect(read("2027-01-05 to 2027-01-09")).toBe("2027-01-05 2027-01-09");

  const sunday = new Date("2027-01-03T10:00:00.000Z");
  expect(read("this week", sunday)).toBe("2027-01-03 2027-01-03");
  expect(read("this weekend", sunday)).toBe("2027-01-03 2027-01-03");
  expect(read("next week", sunday)).toBe("2027-01-04 2027-01-10");
});
