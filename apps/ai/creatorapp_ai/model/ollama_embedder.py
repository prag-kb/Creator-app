from creatorapp_ai.model.post_json import post_json


class OllamaEmbedder:
    model = "nomic-embed-text"

    def __init__(self, base_url: str):
        self.base_url = base_url

    # This model was trained with these two prefixes, and finds less without them.
    def embed_passages(self, texts: list[str]) -> list[list[float]]:
        return self.embed([f"search_document: {text}" for text in texts])

    def embed_question(self, question: str) -> list[float]:
        return self.embed([f"search_query: {question}"])[0]

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        data = post_json(f"{self.base_url}/embeddings", {"model": self.model, "input": texts})["data"]
        if len(data) != len(texts):
            raise RuntimeError("Ollama did not return one embedding for each text")
        return [item["embedding"] for item in data]
