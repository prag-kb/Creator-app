import type { Embedder } from "./Embedder.js";
import { postJson } from "./postJson.js";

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
    const { data } = await postJson<{ data: { embedding: number[] }[] }>(`${this.baseUrl}/embeddings`, {
      model: this.model,
      input,
    });
    if (data.length !== input.length) throw new Error("Ollama did not return one embedding for each text");
    return data.map((item) => item.embedding);
  }
}
