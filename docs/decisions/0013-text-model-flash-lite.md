# 0013 – Text model: `gemini-3.5-flash-lite`

- **Status:** Accepted, 2026-11-03 (Phase 1, from your AI Studio free-tier limits)

## Context
Each first question needs ~2 text-model calls (Understand, answer), each follow-up ~2 more, plus a regeneration when a citation check fails. Your free-tier limits per model:

| Model | Requests/min | Tokens/min | Requests/day |
| --- | --- | --- | --- |
| `gemini-3.6-flash`, `gemini-3-flash`, `gemini-2.5-flash` | 5 | 250,000 | **20** |
| `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` | 15 | 250,000 | **500** |
| `gemini-2.5-flash-lite` | 10 | 250,000 | 20 |

20 requests/day is about 7 questions, too few even to run the eval set once.

## Decision
- **Primary text model: `gemini-3.5-flash-lite`.** It is stable, has the newest Flash-Lite generation on your key, and allows 500 requests/day (~170 questions).
- It is used for **both** Understand and the answer.
- The model ID lives in one constant, so switching is a one-line change.
- **Groq stays the fallback.** With limits this tight it matters more, so adding a Groq key is recommended.

## Revisit
- In Phase 3 and Phase 10, compare Flash-Lite with `gemini-3.6-flash` on a handful of eval questions, staying within the 20/day budget.
- If the full Flash model is clearly better at citing correctly, consider using it for the final answer only.

## Consequences
- **Eval budget:** one full run of ~50 questions costs ~100–150 text calls, about a quarter to a third of a day's quota. Plan eval runs, don't run them casually.
- Free-tier limits can change at any time. Re-check AI Studio if calls start failing with rate-limit errors.
