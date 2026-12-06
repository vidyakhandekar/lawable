# Demo plan: Ask → Answer in the app (target: 2026-12-04)

Decision: [0015](decisions/0015-demo-slice.md). Plain-language version: [demo-explained.md](demo-explained.md).

## Goal
On the iPhone (Expo Go, laptop server over Personal Hotspot):
1. Home screen (Stitch `lawable_home`): type a problem, pick an area, tap **Ask Lawable**.
2. Legal Assessment screen (Stitch `legal_assessment_action_plan`): a real answer from our ingested law, with real "View source" links.
3. Stretch: email-code login (Stitch `login_consent`).

## Contract (done)
`shared/src/chat.ts`:
- `POST /chat/answer`, body `AskRequest { question, area }`.
- Response `AskResponse`: either `Answer` (`kind: "answer"`) or `OutOfScope` (`kind: "out_of_scope"`).
- Errors: non-2xx with `ApiError { error }`.

## Work streams

### Step 0 – Developer (blocks real answers, not the coding)
- [ ] Run `server/db/migrations/0002_sources_and_chunks.sql` in the Supabase SQL editor.
- [ ] `npm run ingest:embed` (77 Code on Wages chunks; 77 of the 1,000 daily embedding requests).
- [ ] `npm run search -- "my employer has not paid my salary" --area worker` and send me the scores.
- [ ] Send the India Code URL the POSH Act PDF came from (to record it and ingest it).

### Step 1 – Backend agent (`server/`)
- [ ] `server/src/llm/gemini.ts`: text-model helper for `gemini-3.5-flash-lite`, JSON schema output, temperature 0.2 (current Gemini docs checked first).
- [ ] `server/src/answer/retrieve.ts`: embed query → `match_chunks_vector` (area filter, top 6) → cosine relevance gate. `RELEVANCE_THRESHOLD` is one named, provisional constant.
- [ ] `server/src/answer/generate.ts`: prompt (answer only from given chunks, cite by `chunkId`, "you may" wording, no deadlines unless in a chunk).
- [ ] `server/src/answer/citations.ts`: every `chunkId` must be retrieved; section mentions in the prose must match retrieved chunks; retry once, then strip.
- [ ] `server/src/answer/assemble.ts`: fill act/section/heading/URL from the database; `lawAsOn` = oldest `last_updated`.
- [ ] `POST /chat/answer` route in `server/src/app.ts`: zod validation, error bodies, request logging without the question text.
- [ ] `npm run ask -- "question" --area worker`: a terminal test of the same pipeline.
- [ ] Typecheck passes.

### Step 1 – UI agent (`app/`), in parallel
- [ ] Theme from `design/serene_legal_intelligence/DESIGN.md` (colours, Plus Jakarta Sans + Inter, radii, spacing).
- [ ] Tab bar: Home, My Chats, Help, Profile (the last three show "Coming soon").
- [ ] Home screen, close to the Stitch screenshot, with the fixes from ARCHITECTURE §10 (one logo, no garbled badge, no "3 Documents Prepared", no fake "Recent Consultation").
- [ ] Legal Assessment screen: Your Situation, Laws That Apply (View source opens the real URL), Your Next Steps, When to get a lawyer, disclaimer, "Based on law as of …".
- [ ] Loading ("thinking"), out-of-scope and error states.
- [ ] `app/src/api/chat.ts`: `askLawable()` using the shared schemas, plus a mock mode until the backend is ready.
- [ ] Typecheck passes; works in Expo Go.

### Step 2 – Me (main session): join and test
- [ ] Switch off the mock, run server + app, test on the iPhone.
- [ ] Set the provisional `RELEVANCE_THRESHOLD` from the measured scores.
- [ ] Check 3–5 answers by hand against the law text: every cited section exists and says what the answer claims.

### Step 3 – Stretch: login (only after Step 2 works)
- [ ] Ask the developer to switch the Supabase email template to a one-time code.
- [ ] Login screen (Stitch `login_consent`, email-only), session storage, server JWT check.
- [ ] Limit: Supabase's built-in email sends only to team members, about 2 emails/hour.

### Step 4 – Ship for the resume
- [ ] Check `.gitignore` (no `.env`); remove the nested `app/.git`, after asking.
- [ ] README: what it does, architecture diagram, how to run, honest "in progress" status.
- [ ] Commit and push to GitHub (when the developer asks).
- [ ] Screen recording of the demo.
- [ ] LEARNING.md entry; update CLAUDE.md status.

## Not in this demo (known gaps, from 0015)
- Understand/Confirm step, PII stripping and emergency check (decision 0001).
- Keyword search and RRF (Phase 8).
- Follow-ups, My Chats, Feedback, Emergency, Help, Profile.
- Legal-aid contacts (need verification).
- Hosting (decision 0006): it runs only while the laptop server is on.

## Gaps found in testing (2026-12-06, API test run + phone D1)
Every cited section and every number (50%, 30 days, 8⅓%, ₹100, 20%, twenty persons, twice the rate, ten times, three years) was checked against the law text: **no wrong citation and no invented number**. The gaps are about wording and completeness:

| # | Gap | Seen in | Fix (later) |
|---|---|---|---|
| G1 | **"may" softens a legal duty.** s26 says the bonus "shall be paid"; the summary said "may be paid". The "you may" rule is meant for the user's options, not for the employer's obligations. | B4 | Prompt: "describe what the law requires with 'must'; use 'you may' only for the user's choices". |
| G2 | Provisos and exceptions are left out: s45(6) (late claims allowed for sufficient cause), s17(3) (government may set other limits), s3 (exception where women's employment is restricted by law). | D1, OT, B1, B6 | Prompt: "mention exceptions and provisos that change the user's options". |
| G3 | The same section appears twice (two parts of s18 shown as two "Section 18" cards). | B3 | Group laws by section in `assemble.ts`. |
| G4 | Next Steps are thin: "who to approach" and claim filing (s45) only appear when s45 happens to be retrieved. | B2, D3 | Query builder (§6.6) + procedure guides; or always retrieve the claims section for "not paid" problems. |
| G5 | The user's false premise is repeated before being corrected ("10 lakh"). | D1 | Prompt: "if the question assumes something the law doesn't say, say so first". |
| G6 | Hindi question → English answer (retrieval worked well). | D2 | Answer in the question's language: a v2 feature, needs a decision. |
| G7 | A deadline is shown as raw legal text ("…referred to in sub-section (1) arises"). | OT | Prompt: deadlines in plain words, keeping the numbers. |
| G8 | A condition is applied to the wrong case: the s54(3) "written direction before prosecution" step was described as applying to underpayment. It applies only to other contraventions and record-keeping offences. (D3 got it right.) Also, s27's condition for reducing the bonus was dropped. | B1 (after fixes) | Prompt: "when a rule applies only to some cases, say which"; consider showing the exact sub-section text under each summary. |

### After the fixes (2026-12-06, the same 9 questions re-run, every claim checked against the law text)
- **G1 fixed:** s26 now says the bonus "must be paid".
- **G2 fixed:** the s45(6) late-claim proviso, s17(3)/(4) and the s3 exception are now mentioned.
- **G3 fixed in code:** laws are grouped by section in `assemble.ts`. This run had no duplicate to merge.
- **G5 fixed:** D1 now starts with "The law provided does not say that you will get 10 lakh compensation…".
- **G7 fixed:** "within a period of three years".
- **Still open:** G4 (B2, B3 and B6 have only one next step), G6 and the new G8.
- **G8, prompt rule 12 added (same day):** s27 now keeps its condition ✅. s54 is only partly fixed: one of two runs still blurs which offences the written-direction step (s54(3)) covers. A prompt alone isn't enough here; the next fix is structural (show the exact sub-section text under each summary, or split long sections into sub-section chunks).
- **No wrong citation and no invented number.** New sections cited this time (s29, s38, s54, s18(5)) were all checked.

## Rules for both agents
- Never invent law: no section numbers, act names or helplines in code, prompts, mocks or tests. Mock data uses obviously fake text such as "Example Act, section X".
- Never read `server/.env`.
- Check current Expo / Gemini / Supabase docs before using their APIs.
- Stay in your own folder. Neither agent edits `shared/`; contract changes go through me.
- No commits.
