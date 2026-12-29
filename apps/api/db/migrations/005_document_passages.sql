-- 005: The passages the chatbot searches, read from the PDFs in apps/ai/documents.

-- pgvector: adds the "vector" type and the <=> operator, which measures how far apart two meanings are.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE document_passages (
  id         UUID PRIMARY KEY DEFAULT uuidv7(),
  -- The document and page are shown with every answer.
  document   TEXT NOT NULL,
  page       INTEGER NOT NULL CHECK (page > 0),
  text       TEXT NOT NULL,
  -- Which model made the embedding. Embeddings from two models can't be compared.
  model      TEXT NOT NULL,
  embedding  vector(768) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- No index on the embedding: with a few hundred passages, checking all of them is fast and exact.
