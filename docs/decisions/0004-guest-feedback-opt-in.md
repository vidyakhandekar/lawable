# 0004 – Opt-in "include this conversation" on feedback

- **Status:** Accepted, 2026-11-02

## Context
The plan wants "Wrong information" feedback turned into fixes and eval cases. A guest's feedback has no saved chat, so without the conversation we can't tell what was wrong.

## Decision
- The Feedback screen gets an **unchecked-by-default** checkbox: "Include this conversation (personal details removed)".
- If ticked, `answer_snapshot` stores:
  - the screened facts (already PII-stripped, see 0001);
  - the answer JSON;
  - the **IDs of the retrieved chunks**, which show whether a bad answer came from bad retrieval or bad generation.
- No IP address, device ID or account link is stored for guests.

## Consequences
- Guest snapshots can't be deleted on request, because nothing links them to a person. The consent text must say so plainly.
- A retention period for snapshots is to be set before launch (Phase 11).
