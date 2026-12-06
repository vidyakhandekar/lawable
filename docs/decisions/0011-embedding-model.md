# 0011 – Embeddings: `gemini-embedding-2` at 768 dimensions

- **Status:** Accepted, 2026-11-03 (Phase 1 check)

## Context
ARCHITECTURE.md assumed a Gemini embedding model with `task_type` settings and asked Phase 1 to confirm whether 768-dimension vectors are normalised. Google's current docs list `gemini-embedding-2` as the latest model; `gemini-embedding-001` is still available.

## Decision
Use `gemini-embedding-2`, `outputDimensionality: 768`.
- **Normalisation:** this model auto-normalises reduced dimensions. Ingest asserts each vector's length is ≈1 anyway.
- **Asymmetric retrieval with prefixes** (this model has no `task_type`):
  - document: `title: <Act> — Section N: <heading> | text: <section text>`
  - query: `task: search result | query: <query>`
- **Similarity:** cosine (`<=>` in pgvector). Because the vectors are unit length, inner product would give the same ranking, so we can switch later for speed with no change in results.

## Why not `gemini-embedding-001`
- It needs manual normalisation below 3,072 dimensions.
- Its input limit is 2,048 tokens, against 8,192 for `gemini-embedding-2`.
- It is the older model.

## Consequences
- The prefix strings are part of the "embedding contract" and live in one constant in `server/src/llm/gemini.ts`. Changing them means re-embedding everything and re-measuring `T`.
