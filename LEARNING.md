# Learning Log

One entry per phase: what was built, the key concept, and one likely interview question.

## Phase 0 – Architecture

**Built:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). System diagram, ingestion and answering flows, folder structure, components, key numbers, risks. Plus 10 decision notes in [docs/decisions/](docs/decisions/README.md).

**Key concept – RAG has two halves.** *Ingestion* (offline): turn law documents into chunks, turn each chunk into an embedding (a list of numbers that captures its meaning), and store them. *Answering* (per question): find the chunks closest to the question, give only those to the LLM, and make it cite them. The LLM is the writer; the database is the source of truth.

**Second concept (from the review) – "best" is not the same as "good".** Reciprocal Rank Fusion merges ranked lists using only positions, so the top result always gets the same score, even when it's irrelevant. To decide whether anything relevant was found, we use a score that measures closeness: cosine similarity between the query and chunk embeddings. RRF picks the order; cosine decides relevance. See [decision 0010](docs/decisions/0010-relevance-threshold-on-cosine.md).

**Interview question:** *"Why not just ask the LLM about Indian law directly?"*
**Answer:** An LLM's built-in knowledge is frozen at training time, has gaps for things like state land laws, and it can confidently invent section numbers. RAG grounds every answer in retrieved text from official sources. Because we know exactly which sections were retrieved, we can check every citation, show source links, and update the law by re-ingesting documents instead of retraining a model.

## Phase 1 – Setup

**Built:**
- **Workspace root:** an npm workspaces monorepo (`app`, `server`, `shared`), with one install and one version of each library.
- **`shared/`:** zod schemas for the area and state IDs and the `/health` response.
- **`server/`:** an Express server with `GET /health`, env validation, and `npm run check:services`.
- **Database:** a first SQL migration that turns on pgvector.
- **`app/`:** an Expo SDK 58 app with one "setup check" screen that calls the server.

**Verified:**
- Typecheck passes in all three packages.
- Exactly one version each of React, React Native, TypeScript and zod.
- `/health` responds.
- The Android bundle builds and contains the shared schema.
- `expo-doctor` passes 20/20 checks.

**Verified with your accounts and phone (2026-11-03):**
- `npm run check:services` was all green: `gemini-embedding-2` returned 768 dimensions with vector length 1.0000; Supabase is on Postgres 17.11 with pgvector 0.8.2.
- The iPhone (Expo Go, over Personal Hotspot) showed "✓ Connected".
- Free-tier text limits led to choosing `gemini-3.5-flash-lite` (500 requests/day) over full Flash (20/day). See decision 0013.

**Debugging lessons from the phone test:**
- **Read the manifest, not just the error screen.** "There was a problem running the requested app" is a generic message. Fetching what Metro serves (`curl http://<ip>:8081/` with an `expo-platform: ios` header) showed `projectRoot: C:\dev\lawable`: Expo had been started in the wrong folder.
- **Check state, don't assume it.** `npx expo whoami` showed the browser login had never completed, even though it seemed to.
- **A program reads its settings once, when it starts.** Metro picked up the new login only after a restart.

**Checked against current docs** (ARCHITECTURE.md §12):
- `gemini-embedding-2` auto-normalises 768-dimension vectors and uses text prefixes instead of task types.
- Expo 58 needs Node ≥ 22.13, so we moved to Node 26 LTS.
- Supabase's built-in email sender only reaches your own team, at 2 emails/hour.
- Gemini's free-tier terms say prompts may be used for training and read by reviewers. That makes PII stripping essential, and a paid tier necessary before any public launch.

**Key concept – where secrets live.** Anything inside a mobile app can be extracted by anyone who downloads it. So:
- `app/.env` holds only public values: the server URL and, later, the Supabase *publishable* key.
- All real secrets (Gemini, Groq, the Supabase *secret* key) stay in `server/.env` on the server, which is git-ignored.
- The app never talks to Gemini directly; it asks our server, and the server asks Gemini.

**Key concept – one source of truth for data shapes.** A zod schema is both a runtime validator and, through `z.infer`, a TypeScript type. Because `shared/` is imported by both the app and the server, a change to an API shape shows up as compile errors on both sides, not as a crash on someone's phone.

**Interview question:** *"Why does your mobile app call your own backend instead of calling the LLM API directly?"*
**Answer:** Three reasons:
1. **Security:** an API key shipped in an app can be extracted and abused, so keys must stay on a server.
2. **Control:** the server is where PII is stripped, retrieval happens, citations are checked and rate limits protect the free quota. None of that can be trusted if it runs on the user's device.
3. **Flexibility:** the server can switch models, for example Gemini → Groq fallback, or change prompts without shipping a new app version.

## Demo slice – Ask → Answer in the app ([decision 0015](docs/decisions/0015-demo-slice.md))

**Built:**
- **Contract first:** `shared/src/chat.ts` (zod) defines `POST /chat/answer`: `{ question, area }` in, `Answer` or `OutOfScope` out. Two agents then built `server/` and `app/` in parallel against it and never edited the same files.
- **Server pipeline** (`server/src/answer/`): `retrieve` (embed the question → `match_chunks_vector`, area filter, top 6 → relevance gate) → `generate` (`gemini-3.5-flash-lite`, temperature 0.2, JSON output, cites by `chunkId`) → `citations` (check, retry once with a stricter prompt, then strip) → `assemble` (act, section, heading and link filled from the database).
- **App:** Home and Legal Assessment screens from the Stitch designs, tab bar, loading / out-of-scope / error states (with Retry). Other tabs show "Coming soon".
- **Shortcuts on purpose** (listed in 0015): no Understand/Confirm step, no PII screening (so only test questions are typed), no emergency check, no legal-aid card, no follow-ups.

**Verified (2026-12-06):** 9 test questions via the API plus phone tests. Every cited section and every number was checked against the law text: no wrong citation and no invented number. Off-topic questions (divorce, biryani, FIR) got the out-of-scope reply. Answers took about 3–4 s.

**Debugging lessons:**
- **"Network down" vs "one host doesn't resolve".** Supabase's free project had paused after about a month idle, so its host gave DNS `ENOTFOUND`. After restoring it, public resolvers (8.8.8.8, 1.1.1.1) found it but Windows still had the failed lookup cached (`ipconfig /flushdns` needs admin, or just wait). Check with a second resolver before blaming your code.
- **Check what is actually listening on the port.** Test E ("server stopped but the app still answers") looked like a bug. An older background server was still on port 3000. `netstat -ano` or `Get-NetTCPConnection` shows it in seconds.
- **External APIs fail sometimes.** Gemini once returned 503 "high demand"; a retry worked. That's why the app has a Retry button and the server maps 429/503 to a clear error.

**Key concept – measure the threshold, don't guess it.** The relevance gate throws away chunks whose cosine similarity is below `T`; if nothing is left, we answer "out of scope" instead of letting the model write from law that doesn't fit. Measured on 2026-12-03 (area worker): 6 in-scope questions scored 0.653–0.718, 6 out-of-scope ones 0.480–0.585. The provisional 0.5 would have let 5 of 6 off-topic questions through. `T = 0.62` sits in the gap. It's a small sample, so re-measure whenever a new law is added.

**Key concept – the model cites IDs, the database supplies the law.** The model only picks `chunkId`s from a list (a JSON-schema `enum`). It never types the act name, section number or link: `assemble.ts` copies those from the chunks table. So a citation can only point to text we actually retrieved and can show.

**Key concept – evaluate answers against the source text, because a prompt tweak can change legal meaning.** A rule "use 'you may' wording" (meant to stop promising outcomes) also softened duties: s26's "shall be paid" became "may be paid" (G1). Fix: "must" for what the law requires, "you may" only for the user's choices. Same 9 questions re-run, every claim re-checked (before/after). That also fixed provisos left out (G2), duplicate section cards (G3, grouped in code), repeating a false premise (G5) and raw legal deadline text (G7). G8 (a condition applied to the wrong case) was only partly fixed by the prompt, so it needs a structural fix (show the exact sub-section text, or smaller chunks). Still open: G4, G6, G8.

**Interview question:** *"How do you stop an LLM from inventing legal citations?"*
**Answer:** Layers, because no single one is enough:
1. **Relevance gate before generation:** if no chunk passes the cosine threshold, the model is never called; we say "out of scope".
2. **Structured output:** the model returns JSON and cites by `chunkId`, restricted to the retrieved IDs by an `enum`.
3. **Facts from the database:** act name, section number and source link are filled in by our code, not written by the model.
4. **Citation checker:** scan all prose for section mentions ("Section 5", "s. 5", "u/s 5"…) and act years; each must match a retrieved chunk. Deadlines must point to a chunk that contains their numbers.
5. **Retry, then strip:** on any problem, regenerate once with a stricter prompt listing the problems; if still wrong, remove the bad sentences. If no valid law is left, answer "out of scope".
Then test it by checking real answers against the statute text, since a correct citation can still carry a wrong summary.
