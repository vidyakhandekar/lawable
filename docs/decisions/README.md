# Decisions

One short note per significant decision: what we chose, why, and what it costs. New decisions get the next number. If a decision is replaced, mark the old one "Superseded by NNNN" instead of deleting it.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-screen-every-user-message.md) | Safety check + PII stripping on every user message, before any AI call | Accepted |
| [0002](0002-email-only-login.md) | Email-only login (one-time code) for v1 | Accepted |
| [0003](0003-schema-additions-and-export.md) | Schema additions and `GET /me/export` | Accepted |
| [0004](0004-guest-feedback-opt-in.md) | Opt-in "include this conversation" on feedback | Accepted |
| [0005](0005-npm-workspaces-shared.md) | npm workspaces with a `shared/` package | Accepted |
| [0006](0006-hosting-deferred.md) | Run locally; choose hosting in Phase 6 | Accepted |
| [0007](0007-help-tab.md) | What the Help tab contains | Accepted |
| [0008](0008-no-langchain-v1.md) | No LangChain.js in v1 | Accepted |
| [0009](0009-followups-recheck-scope.md) | Follow-ups re-run Understand and the scope check | Accepted |
| [0010](0010-relevance-threshold-on-cosine.md) | Relevance threshold on cosine similarity, not RRF score | Accepted |
| [0011](0011-embedding-model.md) | Embeddings: `gemini-embedding-2` at 768 dimensions | Accepted |
| [0012](0012-node-and-expo-versions.md) | Node 26 LTS (via nvm-windows) and Expo SDK 58 | Accepted |
| [0013](0013-text-model-flash-lite.md) | Text model: `gemini-3.5-flash-lite` (500 requests/day vs 20 for Flash) | Accepted |
| [0014](0014-areas-list.md) | A document can belong to several areas (`areas text[]`) | Accepted |
| [0015](0015-demo-slice.md) | Demo slice: Ask → Answer in the app before the full flow (temporary shortcuts listed) | Accepted |
