# 0010 – Relevance threshold on cosine similarity, not RRF score

- **Status:** Accepted, 2026-11-02

## Context
The scope check needs to answer "is anything we found actually relevant?". An RRF score can't answer that. It depends only on rank (`1 / (60 + rank)`), so the #1 result always scores the same, about 1/61, whether it is a perfect match or nonsense. RRF tells us which result is *best*, not whether it is *good*.

## Decision
- **Threshold `T` applies to cosine similarity** between the query embedding and a chunk embedding.
- SQL computes cosine for **every** candidate, including chunks found only by keyword search, so every candidate has a comparable score.
- **Each candidate** is kept only if:
  - its cosine ≥ `T`, **or**
  - it has an **exact glossary-term hit**: a term from the curated per-area glossary (`data/glossary.json`, e.g. "7/12 extract", "Internal Committee") appears both in the query and in the chunk. This is how a precise legal term that embeddings blur can still get through.
- RRF ranks the kept candidates; the top 6 go to the LLM.
- **No kept candidates → out-of-scope response.**

**When the best result is keyword-only** (found by keyword search, low cosine):
- It is kept only through a glossary-term hit.
- A keyword-only match on an ordinary word (e.g. "salary" in an unrelated section) is dropped.
- If keyword-only matches were all we found and none has a glossary hit, the question is out of scope.

**When embeddings are unavailable** (quota or outage), there is no cosine score:
- Only glossary-term hits can pass, and the answer is marked as reduced quality in the logs.
- Otherwise the user sees "We can't search properly right now, please try again shortly" plus free legal aid contacts. They do **not** see the out-of-scope message, which would wrongly say the area isn't covered.

`T` is set by experiment in Phase 3:
1. Print best-cosine scores for clearly in-scope and clearly out-of-scope questions.
2. Place `T` between the two groups.
3. Re-check it in Phase 10 with the eval set.

## Consequences
- We maintain a small glossary per area, which doubles as the query-expansion list for synonyms (e.g. "satbara" for "7/12 extract").
- `T` must be re-measured whenever the embedding model or its dimensions change.
