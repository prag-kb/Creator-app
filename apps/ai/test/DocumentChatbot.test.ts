import { expect, it } from "vitest";
import type { LlmClient, Prompt } from "../src/model/LlmClient.js";
import { DocumentChatbot } from "../src/rag/DocumentChatbot.js";

const price = { document: "pricing.pdf", page: 1, text: "A video call costs ₹1,500" };
const refund = { document: "policies.pdf", page: 2, text: "A refund takes 7 days" };

// Gives the answer we choose, and remembers what it was asked.
class FakeLlm implements LlmClient {
  prompts: Prompt[] = [];
  constructor(private answer: unknown) {}

  async ask<Answer>(prompt: Prompt) {
    this.prompts.push(prompt);
    return this.answer as Answer;
  }
}

function chatbotWith(answer: unknown, passages = [price, refund]) {
  const llm = new FakeLlm(answer);
  const searches: string[] = [];
  const search = {
    search: async (text: string) => {
      searches.push(text);
      return passages.map((passage) => ({ ...passage, similarity: 0.7 }));
    },
  };
  return { llm, searches, chatbot: new DocumentChatbot(search, llm) };
}

it("answers from the passages and names the document and page", async () => {
  const { llm, chatbot } = chatbotWith({ found: true, answer: "It costs ₹1,500.", sources: [1] });

  expect(await chatbot.ask("What does a call cost?")).toEqual({ answer: "It costs ₹1,500.", sources: [price] });
  expect(llm.prompts[0].message).toBe(
    "[1] pricing.pdf, page 1\nA video call costs ₹1,500\n\n[2] policies.pdf, page 2\nA refund takes 7 days\n\nQuestion: What does a call cost?",
  );
});

it("uses the previous question to understand a follow-up", async () => {
  const { llm, searches, chatbot } = chatbotWith({ found: true, answer: "₹800", sources: [1] });
  await chatbot.ask("and for voice?", "What does a video call cost?");

  // It searches for both, and gives each passage to the model once.
  expect(searches).toEqual(["What does a video call cost?\nand for voice?", "and for voice?"]);
  expect(llm.prompts[0].message.split(price.text)).toHaveLength(2);
  expect(llm.prompts[0].message).toContain("Previous question: What does a video call cost?\nQuestion: and for voice?");
});

it("gives no answer when the model found nothing or names no real source", async () => {
  const notFound = { answer: null, sources: [] };
  for (const answer of [
    { found: false, answer: "", sources: [] },
    { found: true, answer: "Paris", sources: [] },
    { found: true, answer: "Paris", sources: [0, 3, 99] },
    { found: true, answer: " ", sources: [1] },
  ]) {
    expect(await chatbotWith(answer).chatbot.ask("What is the capital of France?")).toEqual(notFound);
  }
});

it("does not ask the model when no documents are loaded", async () => {
  const { llm, chatbot } = chatbotWith({ found: true, answer: "Yes", sources: [1] }, []);
  expect(await chatbot.ask("Anything?")).toEqual({ answer: null, sources: [] });
  expect(llm.prompts).toEqual([]);
});
