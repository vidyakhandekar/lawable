# 0001 – Safety check + PII stripping on every user message, before any AI call

- **Status:** Accepted, 2026-11-02
- **Changes plan.md:** "How Lawable Works" step 4 (Privacy) moves to before step 2 (Understand), and applies to every message, not only the first story.

## Context
In the plan, Understand (an LLM call) comes before PII stripping, so the raw story would reach Gemini. Follow-up messages, "Edit details" text and feedback can also contain names, numbers or signs of danger.

## Decision
Every free-text input passes through one function, `screenUserText()`, in this order:
1. **Safety check on the raw text.** Raw, because placeholders like `[PERSON]` could hide a danger signal.
2. **PII stripping.** Phones, emails, ID-like numbers, street addresses and names become placeholders. State, district and city are kept.

It applies to:
- the first story;
- "Edit details" text;
- free-text answers to follow-up questions;
- every `/chat/followup` message;
- feedback review text (stripped before storage; an emergency signal there also shows the emergency card).

**Enforced by types, not memory:** the LLM client accepts only a `ScreenedText` type, which only `screenUserText()` can create. If a route forgets to screen the text, the code does not compile.

**Saved chats** (logged-in users) store the user's original wording, encrypted, so their history reads normally. Only AI calls get the stripped text.

## Consequences
- One extra function call per message, essentially free.
- Name detection remains imperfect (see ARCHITECTURE risks). The input box will ask users not to include names.
