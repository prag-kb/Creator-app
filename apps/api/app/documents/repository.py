import json

from creatorapp_ai.rag.document_search import EmbeddedPassage, FoundPassage

from app.db import query, transaction


def replace_all(model: str, passages: list[EmbeddedPassage]) -> None:
    # One transaction, so the chatbot never sees a half-loaded set.
    with transaction() as conn:
        query("DELETE FROM document_passages", conn=conn)
        for passage in passages:
            query(
                "INSERT INTO document_passages (document, page, text, model, embedding) VALUES ($1, $2, $3, $4, $5)",
                [passage.document, passage.page, passage.text, model, to_vector(passage.embedding)],
                conn,
            )


def find_closest(model: str, embedding: list[float], limit: int) -> list[FoundPassage]:
    # <=> is the distance between two meanings: 0 is the same. 1 minus it gives the similarity.
    rows = query(
        """SELECT document, page, text, 1 - (embedding <=> $2) AS similarity
             FROM document_passages
            WHERE model = $1
            ORDER BY embedding <=> $2
            LIMIT $3""",
        [model, to_vector(embedding), limit],
    )
    return [FoundPassage(**row) for row in rows]


def to_vector(embedding: list[float]) -> str:
    # pgvector reads a vector from text such as "[0.1,0.2]".
    return json.dumps(embedding)
