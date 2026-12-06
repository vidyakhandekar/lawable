# 0015 – Demo slice: Ask → Answer in the app, before the full flow

- **Status:** Accepted, 2026-12-03
- **Changes:** the phase order in plan.md for this slice only. ARCHITECTURE §4.1 stays the target design.

## Context
The developer wants a working, demo-able feature in the mobile app by 2026-12-04 (for a resume). The full answering flow (Understand → Confirm → Answer, PII screening, follow-ups) is several phases away. Phase 2 (ingestion) is not finished yet.

## Decision
Build one thin, end-to-end slice now:
- **Server:** `POST /chat/answer` with `{ question, area }`. Contract: `shared/src/chat.ts`.
  - Vector search only (`match_chunks_vector`), filtered by area. Keyword search and RRF come later (Phase 8).
  - Relevance gate on cosine (decision 0010). The threshold `T` is provisional until we measure it with `npm run search`.
  - `gemini-3.5-flash-lite`, temperature 0.2, JSON schema output, cites by `chunkId`. Act names, section numbers and links come from the database.
  - Citation check (ARCHITECTURE §6.10).
- **App:** the Home and Legal Assessment screens, built from the Stitch designs, plus the tab bar. Other tabs and buttons show "Coming soon".
- **Login (email code):** only after the slice works on the phone. Saved chats are not in this slice.

## Shortcuts (temporary, all to be undone in their normal phases)
1. **No Understand/Confirm step.** The question goes straight to the answer.
2. **No `screenUserText()`** (decision 0001 is not yet applied). Because Gemini's free tier may use prompts for training, **only test questions are typed, never real personal details**, until it is built.
3. **No emergency check.** The Emergency button shows "Coming soon" rather than unverified numbers.
4. **No legal-aid card.** It needs contacts verified from an official source first.
5. **No follow-ups and no saved chats.**

## What does not change
- No invented law: no section numbers, act names or helplines from the Stitch placeholders or from the model.
- Secrets stay in `server/.env`. The app talks only to our server.
- Free tiers only. No new services.

## Consequences
- We get a real, demo-able RAG feature early.
- Each shortcut is a known gap. They are listed in `docs/demo-plan.md` and must be closed before anyone other than the developer uses the app.
