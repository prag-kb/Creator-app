// Turns text into embeddings: lists of numbers that are close together when the meaning is close.
// The app uses a real one and the tests use a fake one, so the search code never knows which it has.
export interface Embedder {
  // Saved with every passage, because embeddings from two models can't be compared.
  readonly model: string;
  embedPassages(texts: string[]): Promise<number[][]>;
  embedQuestion(question: string): Promise<number[]>;
}
