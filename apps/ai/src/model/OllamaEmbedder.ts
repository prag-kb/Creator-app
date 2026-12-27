import type { Embedder } from "./Embedder.js";

const TIMEOUT_MS = 120_000;

export class OllamaEmbedder implements Embedder {
  readonly model = "nomic-embed-text";

  constructor(private baseUrl = "http://localhost:11434/v1") {}

  // This model was trained with these two prefixes, and finds less without them.
  embedPassages(texts: string[]) {
    return this.embed(texts.map((text) => `search_document: ${text}`));
  }

  async embedQuestion(question: string) {
    const [embedding] = await this.embed([`search_query: ${question}`]);
    return embedding;
  }

  private async embed(input: string[]): Promise<number[][]> {
    if (input.length === 0) return [];
    const response = await fetch(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model, input }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Ollama answered ${response.status}: ${await response.text()}`);

    const { data } = (await response.json()) as { data: { embedding: number[] }[] };
    if (data.length !== input.length) throw new Error("Ollama did not return one embedding for each text");
    return data.map((item) => item.embedding);
  }
}
