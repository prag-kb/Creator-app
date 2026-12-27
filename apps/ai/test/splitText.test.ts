import { describe, expect, it } from "vitest";
import { PASSAGE_MAX, splitText } from "../src/rag/splitText.js";

describe("splitText", () => {
  it("keeps a short page as one passage and tidies the spaces", () => {
    expect(splitText("Rate card\n\n  30-minute   call: 1,500 \n")).toEqual(["Rate card\n30-minute call: 1,500"]);
  });

  it("leaves out the page number line", () => {
    expect(splitText("Page 1\nRate card\nSee Page 2 for refunds\nPage 1 of 3")).toEqual(["Rate card\nSee Page 2 for refunds"]);
  });

  it("gives nothing for a page without text", () => {
    expect(splitText(" \n \n")).toEqual([]);
  });

  it("splits a long page, repeats the border and loses no line", () => {
    const lines = Array.from({ length: 40 }, (_, i) => `Line ${i} says something about the price of a call.`);
    const passages = splitText(lines.join("\n"));

    expect(passages.length).toBeGreaterThan(1);
    for (const passage of passages) expect(passage.length).toBeLessThanOrEqual(PASSAGE_MAX);
    for (const line of lines) expect(passages.some((passage) => passage.split("\n").includes(line))).toBe(true);
    expect(passages[0].split("\n")).toContain(passages[1].split("\n")[0]);
  });

  it("splits a page that is one long line, with or without spaces", () => {
    const sentences = "The fee is due in seven days. ".repeat(60).trim();
    const words = splitText(sentences).join("\n").split("\n");
    expect(words.every((line) => line.endsWith("days."))).toBe(true);

    for (const text of [sentences, "x".repeat(2000)]) {
      const passages = splitText(text);
      expect(passages.length).toBeGreaterThan(1);
      for (const passage of passages) expect(passage.length).toBeLessThanOrEqual(PASSAGE_MAX);
    }
  });
});
