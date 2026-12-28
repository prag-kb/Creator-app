import { expect, it } from "vitest";
import { hasRightPassage, isRightAnswer } from "../src/quality/checkAnswer.js";

const expected = { question: "Price?", passageHas: "₹1,500 for a call", answerHas: ["1,500", "Call"] };
const right = { document: "pricing.pdf", page: 1, text: "She charges ₹1,500 for\na call" };
const wrong = { document: "policies.pdf", page: 1, text: "Refunds take 7 days" };

it("finds the passage even when a line ends in the middle", () => {
  expect(hasRightPassage([wrong, right], expected)).toBe(true);
  expect(hasRightPassage([wrong], expected)).toBe(false);
});

it("needs the right words and the right source", () => {
  expect(isRightAnswer({ answer: "A call costs ₹1,500.", sources: [right] }, expected)).toBe(true);
  expect(isRightAnswer({ answer: "A call costs ₹900.", sources: [right] }, expected)).toBe(false);
  expect(isRightAnswer({ answer: "A call costs ₹1,500.", sources: [wrong] }, expected)).toBe(false);
  expect(isRightAnswer({ answer: null, sources: [] }, expected)).toBe(false);
});
