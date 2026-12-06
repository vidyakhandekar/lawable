# Lawable – notes for Claude

Lawable is a mobile-first RAG legal-help assistant for India. The developer is **learning RAG through this project**. Read these first:
- [docs/plan.md](docs/plan.md): the master plan. It wins unless a decision says otherwise.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how it's built.
- [docs/decisions/](docs/decisions/README.md): approved changes to the plan.
- [LEARNING.md](LEARNING.md): progress so far.

## How to work here
- **Teach while building.** Before each part, explain in simple words what it is, why we need it, and the alternatives. Explain every important number (chunk size, top-k, threshold).
- **After each phase:**
  - add a `LEARNING.md` entry (what was built, the key concept, one interview question with its answer);
  - stop for the developer to run it and approve before the next phase.
- **Any change to the plan or architecture:** propose it, get approval, then record it in `docs/decisions/NNNN-*.md` and update ARCHITECTURE.md.
- **Constraints:**
  - JavaScript/TypeScript only, no Python.
  - Free tiers only; ask before adding any service, even a free one.
  - **Never invent laws or section numbers**, not in code, comments, tests, prompts or eval data. The legal content in the Stitch designs is placeholder, not verified law.
  - Collect data by hand from official sources (India Code etc.). Verify links before presenting them. Say when something couldn't be verified.
- **Secrets:** never read, print or ask for the contents of `server/.env`. `app/.env` holds only public values.
- **Check current docs before using Expo, Gemini or Supabase APIs** (see `app/AGENTS.md`). These change often.

## Environment
- Windows. Project at `C:\dev\lawable`; the old OneDrive copy is stale.
- Node 26.13.0 via nvm-windows (`.nvmrc`). npm workspaces: `shared`, `server`, `app`.
- Commands, run from the repo root:
  - `npm run server`
  - `npm run app` (never `npx expo start` from the root)
  - `npm run check:services`
  - `npm run typecheck`
- iPhone + Expo Go over the iPhone's Personal Hotspot. Expo CLI and Expo Go must be signed in to the same account (`npx expo whoami`).
- Free-tier budgets:
  - `gemini-embedding-2`: 1,000 requests/day, 30,000 tokens/minute.
  - `gemini-3.5-flash-lite`: 500 requests/day.

## Current status (update at each phase boundary)
- **Phase 0 (architecture)** and **Phase 1 (setup):** done and approved.
- **Phase 2 (ingest the POSH Act + Code on Wages):** in progress.
  - **Decision 0014 approved** (`areas text[]`).
  - **Parser built** (`server/src/ingest/{extract,structure,chunk}.ts`, `npm run ingest:parse`). Code on Wages: 69/69 sections (matches its table of contents), 77 chunks, written to `data/processed/worker/code-on-wages-2019.json`.
  - Migration `0002_sources_and_chunks.sql` written, **not yet run** (checked 2026-11-04: tables absent).
  - **Built, not yet run:** `npm run ingest:embed` (`server/scripts/ingest/embed.ts`: 1 chunk per request, throttled to 80% of the per-minute limits, resumes via `embed_text_hash`, deletes stale chunks) and `npm run search -- "<query>" [--area worker] [--k 5]` (`server/scripts/search.ts`). Shared `embedOne()` in `server/src/llm/gemini.ts`.
  - ⚠️ `gemini-embedding-2`: an array of plain strings in `contents` returns ONE merged embedding. Always embed one text per call (or wrap each in its own `Content`).
  - Next: the developer reviews the chunks, runs 0002, runs `ingest:embed`, then tries `npm run search`.
  - **Code on Wages:** saved in `data/raw/worker/aA2019-29.pdf` from India Code. It's a clean Word-generated text PDF, recorded in `data/sources.json` and `data/SOURCES.md`.
  - **POSH Act:** waiting for India Code, which returned HTTP 504 on 2026-11-03.
  - The Ministry of WCD copy was rejected: it's a scanned 2013 Gazette, and its OCR misreads subsection numbers. See SOURCES.md "Checked and rejected".
  - The PDF text library will be `pdf-parse` 2.4.5; it was tested in the scratchpad on both files.
- **Demo slice (decision 0015), 2026-12-06:** built and working on the iPhone. See `docs/demo-plan.md` (checklist + gaps G1–G7) and `docs/demo-test-cases.md`.
  - Migration 0002 run; all 77 Code on Wages chunks embedded.
  - `POST /chat/answer` (`server/src/answer/`), `npm run ask`. `RELEVANCE_THRESHOLD = 0.62`, measured on 2026-12-03.
  - App: Home + Answer screens (Stitch), `MOCK_MODE = false`.
  - Next: fix G1, G2, G3, G5, G7 and re-run the same test questions.
  - The POSH PDF is in `data/raw/women_at_work/` (India Code, text PDF) but is not yet in `sources.json`; its URL is needed from the developer.
- Supabase free projects pause after about a week idle (→ DNS `ENOTFOUND`); restore from the dashboard. Windows may cache the failed lookup for a while afterwards.
- **Git:** the first commit was made 2026-12-06; the nested `app/.git` was removed. Commit only when the developer asks.
