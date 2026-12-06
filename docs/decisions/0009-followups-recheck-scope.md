# 0009 – Follow-ups re-run Understand and the scope check

- **Status:** Accepted, 2026-11-02

## Context
Reusing the first question's facts for every follow-up breaks when the user changes subject. For example, after a salary question: "also, my neighbour built on my land in Telangana". The old facts would search corporate law, filtered to the wrong state.

## Decision
`POST /chat/followup` runs:
1. `screenUserText()` (0001).
2. **Understand again**, with the previous facts as context (temperature 0). This reuses `understand.ts`; there is no new component. It returns `sameTopic: true | false` plus updated facts.
3. Then:
   - **Same topic:** merge the new facts (e.g. "I have salary slips") and continue.
   - **New topic or area:** drop the old area and state; run the **area scope check** on the new facts.
     - Out of scope → out-of-scope response.
     - In scope but key facts missing (e.g. which state) → a `needsConfirmation` response: confirmation text + up to 3 follow-up questions, exactly like `/chat/understand`.
     - In scope with facts complete → continue.
4. Retrieve → relevance gate (0010) → generate → citation check, as in `/chat/answer`.

So `/chat/followup` returns one of `Answer`, `OutOfScope` or `NeedsConfirmation`.

## Consequences
- One extra LLM call per follow-up (~4 AI calls instead of ~3). This counts against free-tier limits; see ARCHITECTURE risks.
- The app must handle a confirmation step appearing in the middle of a chat.
