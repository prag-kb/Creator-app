import type { DocumentAnswer } from "../rag/DocumentChatbot.js";
import type { Passage } from "../rag/readDocuments.js";
import type { CoveredQuestion } from "./questions.js";

// A PDF line can end in the middle of the words we look for, so line breaks count as spaces.
export function hasRightPassage(passages: Passage[], { passageHas }: CoveredQuestion) {
  return passages.some(({ text }) => text.replace(/\s+/g, " ").includes(passageHas));
}

// Right means: the expected words are in the answer, and it names the passage they came from.
export function isRightAnswer({ answer, sources }: DocumentAnswer, expected: CoveredQuestion) {
  const words = answer?.toLowerCase() ?? "";
  return expected.answerHas.every((part) => words.includes(part.toLowerCase())) && hasRightPassage(sources, expected);
}
