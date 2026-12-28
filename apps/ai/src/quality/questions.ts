export type CoveredQuestion = {
  question: string;
  previousQuestion?: string;
  passageHas: string; // words from the passage that holds the answer
  answerHas: string[]; // what a right answer must contain
};

// Update these when a PDF changes.
export const COVERED_QUESTIONS: CoveredQuestion[] = [
  { question: "What do I charge for a 30-minute video call?", passageHas: "₹1,500 for a 30-minute", answerHas: ["1,500"] },
  { question: "Can a fan get their money back if they cancel?", passageHas: "If a fan cancels at least 24 hours", answerHas: ["24 hours"] },
  { question: "What does Ananya charge for a 45-minute video call?", passageHas: "does not offer 45-minute calls", answerHas: ["not"] },
  { question: "How much would a brand pay for a reel in 3 days?", passageHas: "A rush fee of 25 percent", answerHas: ["15,000"] },
  { question: "Which languages does Ananya speak?", passageHas: "speaks English and Hindi", answerHas: ["English", "Hindi"] },
  { question: "How long does a reel take to deliver?", passageHas: "delivers a reel within 7 days", answerHas: ["7 days"] },
  { question: "Can a brand use my content in paid ads?", passageHas: "in paid ads costs an extra 20 percent", answerHas: ["20"] },
  // Follow-ups, which need the question before them.
  { question: "least amount?", previousQuestion: "price?", passageHas: "The cheapest call is", answerHas: ["800"] },
  { question: "and for voice?", previousQuestion: "What do I charge for a 30-minute video call?", passageHas: "₹1,300 for a 30-minute voice", answerHas: ["1,300"] },
  { question: "What is my refund policy?", previousQuestion: "price?", passageHas: "If a fan cancels at least 24 hours", answerHas: ["24 hours"] },
];

// The right answer to these is "I couldn't find that".
export const UNCOVERED_QUESTIONS = ["Does Ananya own a car?", "How do I bake bread?", "What is the capital of France?"];
