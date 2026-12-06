# Lawable – Architecture

> Status: **Approved 2026-11-02**, with the changes recorded in [decisions/](decisions/README.md) 0001–0010.
> The master plan is [plan.md](plan.md). This doc explains *how* the plan is built. Where this doc differs from the plan, the difference is an approved decision, linked inline as (→ 00NN).

Mermaid diagrams render on GitHub and in VS Code (with the "Markdown Preview Mermaid Support" extension).

---

## 1. RAG in one paragraph

An LLM on its own answers from memory, and its memory of Indian law is incomplete, out of date, and sometimes invented. **RAG (Retrieval-Augmented Generation)** fixes this in two steps. First, *retrieve*: search our own database of real law text for the few sections that match the user's problem. Second, *generate*: give those sections to the LLM and tell it to answer **only** from them, citing each one. The LLM becomes a writer and explainer, not a source of facts. Because we know exactly which sections it was given, we can check every citation it makes (§6.10).

Everything below is either **ingestion** (filling the database with law text, done offline) or **answering** (retrieve + generate, done per question).

---

## 2. System overview

```mermaid
flowchart LR
  subgraph Phone["📱 Expo app (React Native + TS)"]
    UI["Screens"]
    Mem[("Guest chat memory<br/>(in app, this session only)")]
  end

  subgraph Server["🖥️ Node + Express API (TS)"]
    Screen["screenUserText()<br/>safety check + PII stripper"]
    Und["Understand<br/>(fact extraction)"]
    Ret["Hybrid retriever<br/>+ relevance gate"]
    Gen["Answer generator"]
    Cite["Citation checker"]
    Enc["Chat encryption"]
  end

  Shared["shared/<br/>zod schemas + types"]

  subgraph Google["Google Gemini API (free tier)"]
    LLM["LLM"]
    Emb["Embedding model"]
  end
  Groq["Groq LLM<br/>(backup only)"]

  subgraph Supa["Supabase (free tier)"]
    Auth["Auth (email code)"]
    DB[("Postgres tables<br/>chunks · sources · chats · feedback")]
    Vec["pgvector index"]
    FTS["Full-text index"]
  end

  subgraph Laptop["💻 Your laptop (offline)"]
    Raw[/"data/raw PDFs + HTML"/]
    Ing["Ingestion script"]
  end

  UI -- "HTTPS JSON" --> Screen
  UI -- "login only" --> Auth
  Screen --> Und
  Und --> LLM
  Gen --> LLM
  Gen -. "if Gemini fails" .-> Groq
  Ret --> Emb
  Ret --> Vec
  Ret --> FTS
  Enc --> DB
  Raw --> Ing --> Emb
  Ing --> DB
  Shared -.-> UI
  Shared -.-> Server
```

**Trust boundaries (important):**
- The app holds **no secret keys**. It only talks to our server and to Supabase Auth (for login). Gemini, Groq and the Supabase **secret** key (`sb_secret_…`) live in `server/.env`. The app gets only the Supabase **publishable** key (`sb_publishable_…`), which is safe to ship because Row Level Security limits what it can do.
- **Every** piece of user text passes through `screenUserText()` before any AI call: the first story, edits, follow-up answers, follow-up messages, feedback (→ 0001). The LLM client accepts only the `ScreenedText` type that function returns, so skipping it is a compile error.
- The ingestion script runs on your laptop. It is the only thing that writes to `chunks` and `sources`.

---

## 3. Flow A – Ingestion (offline; run once, and again when a law changes)

```mermaid
flowchart LR
  A[/"data/raw/&lt;area&gt;/*.pdf | *.html"/] --> B["1. Extract text<br/>pdf-parse / cheerio"]
  B --> C["2. Clean<br/>headers, footers, page nos,<br/>broken hyphenation"]
  C --> D["3. Split by structure<br/>Act → Chapter → Section<br/>(long sections → subsections)"]
  D --> E["4. Attach metadata<br/>from data/sources.json"]
  E --> F[/"data/processed/*.json<br/>👀 you review chunks here"/]
  F --> G["5. Embed each chunk<br/>task = document"]
  G --> H[("6. Upsert into<br/>Supabase chunks")]
```

The extra stop at `data/processed/` is on purpose. It splits ingestion into **parse** (free, no API calls) and **embed** (uses API quota). You can open the JSON, check that the sections came out right, and rerun parsing as often as you like without spending quota. Messy government PDFs will need this.

**What a chunk looks like** (placeholder values, not real law):

```json
{
  "id": "posh-2013-s-N",
  "act_name": "<Act name as printed>",
  "section": "N",
  "section_heading": "<heading as printed>",
  "chapter": "<chapter heading>",
  "doc_type": "act",
  "areas": ["women_at_work"],
  "state": "central",
  "source_id": "<sources.id>",
  "source_url": "https://www.indiacode.nic.in/...",
  "last_updated": "YYYY-MM-DD",
  "text": "<exact section text>",
  "embed_text": "<Act name> — Chapter … — Section N: <heading>\n<exact section text>"
}
```

`embed_text` puts the act, chapter and heading in front of the section text before embedding. A section on its own often says only "the employer shall…" and doesn't name its law. With the header, its vector carries that context. This trick is called a *contextual header*.

---

## 4. Flow B – Answering a question

> **Demo slice (→ 0015):** for now `POST /chat/answer` takes `{ question, area }` directly (contract in `shared/src/chat.ts`). It skips Understand/Confirm and `screenUserText()`, and uses vector search only. The flow below is still the target.

### 4.1 First question: `/chat/understand` → user confirms → `/chat/answer`

```mermaid
flowchart TD
  subgraph U["POST /chat/understand"]
    A["User's story"] --> S1["screenUserText()<br/>① safety check on raw text<br/>② strip PII"]
    S1 -- "emergency" --> E["Flag → app shows<br/>112 · 181 · 15100 FIRST"]
    S1 --> D["LLM: extract facts as JSON<br/>area, state, parties, what, when, documents<br/>+ emergency flag (2nd safety net)"]
    E -.-> D
    D --> F{"Area in v1 scope?"}
    F -- no --> O["Out-of-scope response"]
    F -- yes --> G["Return: confirmation text<br/>+ up to 3 follow-up questions"]
  end

  G --> H["📱 User confirms / edits /<br/>taps chips or skips"]

  subgraph AN["POST /chat/answer"]
    H --> S2["screenUserText() on any free text<br/>(edits, typed answers)"]
    S2 --> I["Build short search query from facts"]
    I --> R["Retrieve + relevance gate (§4.3)"]
    R -- "nothing relevant" --> O2["Out-of-scope response"]
    R -- "top 6 chunks" --> Q["LLM: four-part answer as JSON,<br/>ONLY from these chunks"]
    Q --> C{"Every citation is one<br/>of the retrieved chunks?"}
    C -- "no (1st time)" --> Q
    C -- "no (2nd time)" --> X["Drop unverified citations"]
    C -- yes --> T["Return answer + sources<br/>+ 'as of' date + disclaimer"]
    X --> T
  end
```

### 4.2 Follow-ups: `/chat/followup` (→ 0009)

A follow-up can change the subject, so it never reuses old facts blindly.

```mermaid
flowchart TD
  A["Follow-up message"] --> S["screenUserText()<br/>safety check + PII strip"]
  S -- "emergency" --> E["Emergency card in this turn"]
  S --> U["LLM: Understand again,<br/>with previous facts as context"]
  U --> D{"Same topic?"}
  D -- yes --> M["Merge new facts<br/>(e.g. 'I have salary slips')"]
  D -- "no: new topic / area" --> N["Drop old area + state"]
  N --> F{"New area in v1 scope?"}
  F -- no --> O["Out-of-scope response"]
  F -- "yes, key facts missing" --> NC["NeedsConfirmation:<br/>confirmation + ≤3 follow-ups"]
  F -- "yes, facts complete" --> M2["Use new facts"]
  M --> R["Retrieve → relevance gate →<br/>generate → citation check<br/>(same as /chat/answer)"]
  M2 --> R
```

So `/chat/followup` returns one of three things: `Answer`, `OutOfScope` or `NeedsConfirmation`.

### 4.3 Retrieval and the relevance gate (→ 0010)

```mermaid
flowchart TD
  Q["Search query + filters<br/>chunk areas include user's area,<br/>state ∪ central"] --> V["Vector search: top 20"]
  Q --> K["Keyword search: top 20"]
  V --> C["Candidates (union)<br/>cosine computed for EVERY candidate"]
  K --> C
  C --> G{"Per candidate:<br/>cosine ≥ T<br/>OR exact glossary-term hit?"}
  G -- no --> X["Drop"]
  G -- yes --> Keep["Keep"]
  Keep --> Any{"Any kept?"}
  Any -- no --> O["Out-of-scope response"]
  Any -- yes --> RRF["Rank kept candidates with RRF → top 6"]
```

- **The threshold uses cosine similarity, not the RRF score.** RRF uses only *ranks*, so the #1 result gets the same score whether it is perfect or irrelevant. Cosine measures how close in meaning a chunk actually is.
- **Keyword-only results** (found by keyword search, low cosine) survive only through an **exact glossary-term hit**: a curated legal term such as "7/12 extract" appears in both the query and the chunk. A match on a common word like "salary" is dropped.
- **If embeddings are unavailable** (quota or outage), there is no cosine. Only glossary-term hits can pass. Otherwise the user sees "We can't search properly right now, please try again shortly" plus legal aid contacts, **not** the out-of-scope message.

---

## 5. Repository structure

npm workspaces: `app`, `server`, `shared` (→ 0005).

```
lawable/
├── package.json              # workspaces + root scripts (npm run eval, …)
├── app/                      # Expo (React Native + TS) mobile app
│   ├── src/app/              # Expo Router screens (file = route)
│   │   ├── index.tsx         #   Welcome
│   │   ├── home.tsx
│   │   ├── chat/[id].tsx     #   Chat thread: confirmation → answer → follow-ups
│   │   ├── emergency.tsx     #   modal, reachable from every screen
│   │   ├── help.tsx          #   Help tab (→ 0007)
│   │   ├── feedback.tsx
│   │   ├── chats.tsx         #   My Chats
│   │   ├── login.tsx         #   email → one-time code (→ 0002)
│   │   └── profile.tsx
│   ├── src/components/       # AnswerCard, FollowUpChips, EmergencyButton, ThinkingDots…
│   ├── src/theme/            # tokens.ts: colours, fonts, radii, spacing from DESIGN.md
│   ├── src/api/              # typed client for our server
│   └── src/constants/        # helplines (112, 181, 15100), verified legal-aid contacts
├── shared/                   # zod schemas + inferred TS types used by app AND server
│   └── src/                  # facts.ts, answer.ts, api.ts
├── server/                   # Node + Express (TS)
│   ├── src/routes/           # chat.ts, feedback.ts, chats.ts, me.ts
│   ├── src/pipeline/         # screen.ts (safety + pii), understand.ts, query.ts,
│   │                         # retrieve.ts, generate.ts, citations.ts
│   ├── src/llm/              # gemini.ts, groq.ts, one shared interface
│   ├── src/db/               # supabase client, encryption.ts
│   ├── src/ingest/           # extract.ts (PDF → text), structure.ts (text → sections),
│   │                         # chunk.ts (sections → chunks)
│   ├── db/migrations/        # SQL: tables, indexes, RLS, match_chunks()
│   └── scripts/              # check-services.ts; ingest/parse.ts, ingest/embed.ts (Flow A); search.ts
├── data/
│   ├── raw/<area>/           # original official files, untouched
│   ├── processed/<area>/     # parsed chunks as JSON (reviewable, committed)
│   ├── glossary.json         # per-area exact legal terms + synonyms (→ 0010)
│   ├── sources.json          # machine-readable source list
│   └── SOURCES.md            # human-readable: every law, link, "as of" date
├── eval/
│   ├── questions.json        # ~50 cases + out-of-scope + emergency + topic-change cases
│   ├── run.ts                # `npm run eval`
│   └── RESULTS.md
├── design/                   # Stitch exports (reference only, not shipped)
├── docs/
│   ├── plan.md
│   ├── ARCHITECTURE.md
│   └── decisions/            # one short note per big decision
├── LEARNING.md
└── README.md
```

Areas use fixed IDs everywhere (folders, DB, API): `worker`, `land`, `women_at_work`, `corporate`. State IDs: `central`, `MH`, `TS`. Adding a new area means a new ID, new files in `data/raw/<area>/`, glossary entries, and an ingest run. No code changes, as the plan requires.

---

## 6. Components: job, inputs, outputs, why

### 6.1 Mobile app — Expo + React Native + TypeScript
- **Job:** all screens; holds guest chat memory in app state; calls our API; shows Emergency Help on every screen.
- **In / out:** user taps and text → JSON requests; JSON responses (validated with `shared/` schemas) → rendered cards.
- **Why:** you already know React Native; Expo gives Android + iOS from one codebase, with no native build setup.
- **Alternatives:** Flutter (new language), PWA (weaker on budget Android, no app-store presence).
- **Styling:** a `theme/tokens.ts` built from DESIGN.md + `StyleSheet`. The Stitch HTML uses Tailwind classes, which don't run in React Native. NativeWind (Tailwind for RN) is the alternative, but the Stitch classes are inconsistent between screens, so copying them would copy the inconsistency too.

### 6.2 API server — Node + Express + TypeScript
- **Job:** runs the whole pipeline; the only holder of secret keys; encrypts saved chats.
- **Why:** same language as the app; Express is the most-documented Node framework, which helps while learning.
- **Alternatives:** Fastify (faster, less tutorial material), Supabase Edge Functions (Deno, fewer moving parts, but harder to debug locally).
- **Stateless for guests:** the server stores nothing for guests. For `/chat/followup` the app sends the confirmed facts and the last few turns with each request.
- **Validation:** the `shared/` zod schemas check every request body and every LLM JSON output. An LLM sometimes returns malformed JSON, and we want that to fail loudly instead of breaking the screen.
- **Rate limit:** a simple per-IP limit, so one user (or a bot) can't use up the free AI quota for everyone.
- **Logs:** request IDs, timings and error codes only. **Never log user stories.**
- **Runs locally** until Phase 6. The phone reaches it on the laptop's LAN IP address (→ 0006).

### 6.3 Shared schemas — `shared/` (→ 0005)
- **Job:** one definition of `Facts`, `Answer`, `OutOfScope`, `NeedsConfirmation` and every request body, as zod schemas with inferred TypeScript types.
- **Why:** if the server's answer shape changes, the app stops compiling until it's updated, instead of failing at runtime on a phone.

### 6.4 `screenUserText()` — safety check + PII stripper (→ 0001)
One function, two steps, run on **every** free-text input: the first story, "Edit details" text, typed follow-up answers, every `/chat/followup` message, and feedback text.

**Step 1 – Safety check (on the raw text).**
- **Detects:** violence, threats or immediate danger, including an eviction happening right now.
- **Why it runs first:** placeholders like `[PERSON]` could hide a danger signal.
- **Why rules:** a keyword list is instant, free, works when Gemini is down, and can be tested exactly. It misses some phrasings, so Understand also returns an `emergency` flag as a second net. Either one triggers the emergency card.
- **Bias:** a false alarm costs one extra card; a miss could cost much more. Tuned toward over-triggering.

**Step 2 – PII stripping.**
- **What it does:** replaces personal details with `[PHONE]`, `[EMAIL]`, `[ID_NUMBER]`, `[ADDRESS]` or `[PERSON]`.
- **Keeps:** state, district and city. They change the answer and don't identify a person.
- **How:**
  - regex for phones, emails, Aadhaar-like 12-digit numbers and PAN-like patterns;
  - a small JS NLP library for person names. ⚠️ This is imperfect; see Risks.
- **Why:** free-tier AI APIs may use prompts to improve their products, and the DPDP Act asks us to minimise processing.

**Output:** `{ text: ScreenedText, emergency: boolean, reasons: string[] }`. The LLM client accepts only `ScreenedText`.

**Saved chats** keep the user's original wording (encrypted) so their history reads normally. Only AI calls see the stripped text.

### 6.5 Understand (fact extraction)
- **Job:** turn a messy story into structured facts and decide what's missing. It is also reused for every follow-up (→ 0009).
- **In:** screened text (+ previous facts, for follow-ups). **Out:**
  ```ts
  { area, state, parties, whatHappened, howLongAgo, documents[], employerSize?,
    emergency: boolean, inScope: boolean, sameTopic?: boolean, missingFacts[],
    confirmationText, followUps: [{ id, question, why, options[] }] /* max 3 */ }
  ```
- **Why:** searching with a long, emotional story retrieves poorly. Clean facts make a clean query, and asking about missing facts (especially the **state**) prevents wrong-state answers.
- **Settings:** temperature 0. Extraction should be deterministic, not creative.
- **Rule:** follow-up questions come only from a fixed per-area list of facts that change the answer (state, duration, documents, employer size). The LLM picks from that list; it does not invent new kinds of questions.
- **Follow-ups:**
  - If `sameTopic` is false, the old area and state are dropped and the scope check runs again on the new facts.
  - If key facts are now missing, the response is `NeedsConfirmation`, not an answer.

### 6.6 Query builder
- **Job:** facts → one short search string, e.g. `"unpaid wages notice period employer refuses salary"`, plus filters `{ area: "corporate", states: ["MH","central"] }`. Glossary synonyms are added (e.g. "satbara" ↔ "7/12 extract").
- **Why:** this is *query rewriting*. The search sees only the legally relevant words, with the user's feelings and names left out.

### 6.7 Hybrid retriever + relevance gate (Supabase: pgvector + Postgres full-text)
- **Job:** find the most relevant chunks, and decide whether *anything* relevant was found.
- **In:** query string + filters. **Out:** up to 6 chunks with their cosine scores and glossary hits, or "nothing relevant".
- **Vector search** (meaning): embed the query, then find the nearest chunk vectors by cosine similarity. It catches "boss didn't pay me" ≈ "payment of wages".
- **Keyword search** (exact words): Postgres `tsvector` full-text. It catches exact terms like "7/12 extract", "gratuity" or "Internal Committee" that embeddings can blur.
- **Relevance gate:** see §4.3 and → 0010. Cosine is computed for every candidate, including keyword-only ones. A candidate is kept if cosine ≥ `T` or it has an exact glossary-term hit.
- **Merge:** Reciprocal Rank Fusion over the kept candidates: `score = Σ 1 / (60 + rank)`. RRF needs only ranks, so we never compare a cosine score with a keyword score (they are on different scales).
- **Runs as one SQL function** `match_chunks(...)` called from the server: both searches and all cosine scores in one database round-trip.
- **Why Supabase:** one free database for vectors, keyword search, auth, chats and feedback.
- **Alternatives:** Pinecone/Qdrant (vector only; we'd still need a second DB), Elasticsearch (heavy).

### 6.8 Answer generator
- **Job:** write the four-part answer from the retrieved chunks only.
- **In:** facts + up to 6 chunks (each labelled with its chunk ID). **Out (JSON, schema-enforced):**
  ```ts
  { situation: string,
    laws: [{ chunkId, plainSummary }],
    nextSteps: [{ title, detail, whoToApproach?, documents?: string[], deadline?: string, basedOnChunkId? }],
    lawyer: { whenToGetOne: string } }
  ```
- **The model cites by `chunkId`, not by writing "Section N".** The server then fills in the act name, section number and source URL from **our database**. So the citation list itself can't contain an invented section.
- **Wording rules in the prompt:** "you may", "you can apply for"; no promised outcomes; deadlines only if they appear in a provided chunk.
- **Free legal aid contacts** (NALSA 15100, state SLSAs) come from `app/src/constants`, verified by hand. Never from the LLM.
- **Settings:** temperature ~0.2: a little natural wording, little invention. Gemini's structured-output (JSON schema) mode enforces the shape.

### 6.9 Response assembler
- Adds **"Based on law as of [date]"**: the **oldest** `last_updated` among the cited sources, the most cautious choice. Adds the disclaimer and source links.

### 6.10 Citation checker
- **Job:** catch hallucinated law.
- **Checks:**
  1. Every `chunkId` the model returned is in the retrieved set.
  2. The prose is scanned for "Section/Sec./s. N" and act names; every mention must match a retrieved chunk.
- **On failure:** regenerate once with a stricter instruction. If it fails again, remove the bad sentences or citations and log the case for the eval set.

### 6.11 LLM client — Gemini primary, Groq backup
- One small interface (`generateJSON(prompt: ScreenedText-based, schema)`), two implementations. If Gemini returns a rate-limit or server error, retry once, then use Groq.
- ⚠️ Groq does **not** provide embeddings. If the Gemini *embedding* quota runs out, retrieval runs in the degraded mode described in §4.3.

### 6.12 Embeddings — `gemini-embedding-2` at 768 dimensions (→ 0011)
- **Asymmetric retrieval through text prefixes.** This model has no `task_type` setting; the prefix tells it which side of the search the text is on:
  - chunks: `title: <Act> — Section N: <heading> | text: <section text>`. This is our contextual header (§3) in the model's own format.
  - queries: `task: search result | query: <search query>`.
- **Dimensions: 768.**
  - Google lists 768 among its recommended sizes.
  - This model **normalises reduced-dimension vectors automatically**, so the vectors come back at length 1.
  - Ingest still checks that each vector's length is ≈1, a cheap guard against a silent API change.
- **Input limit:** 8,192 tokens, far above our ~800-token chunk cap.
- **Rule:** the same model, dimensions and prefixes must be used at ingest and query time. Changing any of them means re-embedding everything **and re-measuring `T`**.

### 6.13 Auth + saved chats
- **Login:** email only, with a one-time code (→ 0002).
  - Supabase Auth is used from the app with the publishable key. (Supabase's older `anon` / `service_role` keys are being retired by the end of 2026; we use the new publishable / secret keys from the start.)
  - The app sends the user's JWT to our server, which verifies it.
  - A code rather than a magic link, because a link needs deep-link setup to open the app.
- **Saved chats:** the server encrypts `messages` with **AES-256-GCM** before storing (Node `crypto`, key in `server/.env`, random IV per chat).
- **Honest wording:** this is *encryption at rest*. It protects against a database leak, but our server can still decrypt. It is **not** end-to-end encryption, and the UI must not say so.
- **Row Level Security** is on for every table, so the publishable key can't read anything directly.

---

## 7. Key numbers (starting values, tuned in Phase 10 with `npm run eval`)

| Setting | Start | Why |
| --- | --- | --- |
| Chunk unit | 1 legal section | One chunk = one citable unit. Fixed-size chunks would cut sections in half and mix two sections in one chunk. |
| Max chunk size | ~800 tokens (~3,000 chars), else split at subsections; each piece keeps the section header | An embedding squeezes a whole chunk into one vector, so very long chunks blur together. Most sections are far shorter, so this cap rarely fires. |
| Embedding dimensions | 768 (confirmed in Phase 1, → 0011) | One of Google's recommended sizes, auto-normalised by `gemini-embedding-2`. pgvector's fast HNSW index supports up to 2,000 dimensions. 768 keeps storage small on the 500 MB free DB with a small quality cost compared with 3,072. |
| Vector candidates | top 20 | Wide net before the relevance gate; cheap (one SQL query). |
| Keyword candidates | top 20 | Same. |
| RRF constant k | 60 | The standard value from the original RRF paper; it stops the #1 result of one list from dominating. Rarely needs tuning. |
| Chunks sent to the LLM (final top-k) | up to 6 | Enough for the main section + a definition + a procedure. More chunks = more tokens and more chance the LLM cites a marginal section. We'll measure recall@6 vs @10. |
| Relevance threshold `T` | **cosine similarity; set by experiment in Phase 3** | Applied per candidate to cosine, never to RRF score (→ 0010). We'll print best-cosine scores for clearly in-scope and clearly out-of-scope questions and put `T` between the two groups. |
| Follow-up questions | ≤ 3 | Plan rule; each extra question loses users. |
| Conversation context for follow-ups | facts + last 6 messages | Keeps prompts small and within free-tier token limits. |
| LLM temperature | 0 (Understand), 0.2 (answer) | Facts must be exact; answers need a little natural wording. |
| AI calls per question | ~3 first question (understand, embed, answer); ~4 per follow-up | Free-tier budget: text model `gemini-3.5-flash-lite` allows 500 requests/day (~170 questions); embeddings allow 1,000/day, shared with ingestion (→ 0013). |

---

## 8. Data model (Supabase) (→ 0003, 0014)

```sql
sources  (id, title, url, areas text[], state, date_downloaded, version, last_verified, doc_type)
chunks   (id, source_id → sources, text, embed_text, embedding vector(768),
          act_name, section, section_heading, chapter, areas text[], state,
          source_url, last_updated, doc_type, fts tsvector (generated))
chats    (id, user_id → auth.users, title, area, created_at, updated_at, encrypted_messages, iv)
feedback (id, chat_id?, user_id?, review_text (PII-stripped), reasons text[], created_at,
          answer_snapshot? (only with opt-in consent → 0004))
```

- `doc_type` (`act` | `rules` | `procedure_guide`) lets the Next Steps cite procedure guides (labour department, revenue department) separately from law.
- `answer_snapshot` holds the screened facts, the answer JSON and the retrieved chunk IDs. The chunk IDs show whether a bad answer came from retrieval or from generation.
- `areas` is a list because one law can serve several areas: the Code on Wages serves both `worker` and `corporate` (→ 0014). Search keeps a chunk when its `areas` overlap the user's area (`areas && array[...]`).
- Indexes: HNSW on `embedding`, GIN on `fts`, GIN on `areas`, B-tree on `state`.

## 9. API (request → response, short form)

| Endpoint | In | Out |
| --- | --- | --- |
| `POST /chat/understand` | `{ story }` | `{ emergency, inScope, facts, confirmationText, followUps[] }` |
| `POST /chat/answer` | `{ facts, followUpAnswers }` | `Answer` or `OutOfScope` |
| `POST /chat/followup` | `{ facts, history[], message }` | `Answer`, `OutOfScope` or `NeedsConfirmation` (→ 0009). Every response also carries `emergency` |
| `POST /feedback` | `{ chatId?, reviewText?, reasons[], includeConversation, answerSnapshot? }` | `{ ok, emergency }` |
| `GET /chats` · `GET /chats/:id` | JWT | list / one chat (decrypted) |
| `DELETE /chats/:id` · `DELETE /me` | JWT | `{ ok }`. `/me` deletes chats, feedback and the auth user |
| `GET /me/export` | JWT | JSON file: account email, saved chats (decrypted), the user's feedback (→ 0003) |

---

## 10. Design notes from the Stitch export

**Screen → route map:**

| Design | Route |
| --- | --- |
| Welcome | `index` |
| Home | `home` |
| Confirmation + Answer | `chat/[id]` (one thread, two states; `NeedsConfirmation` mid-chat reuses the confirmation card) |
| Out of Scope | a state inside `chat/[id]` |
| Emergency | `emergency` modal |
| Help tab | `help` (→ 0007): Emergency, verified legal-aid contacts, Send feedback, About & disclaimer |
| Feedback | `feedback`, plus the unchecked-by-default "Include this conversation (personal details removed)" checkbox (→ 0004) |
| My Chats, Login, Profile | their own routes |

**Login design updated** (→ 0002). [design/login_consent/](../design/login_consent/) is now email-only:
- Step 1: email. Step 2: one-time code, with "Change email" and "Resend code".
- The consent box now also says what we store and why.
- "Case timelines" (not a feature) was removed.
- `screen.png` was re-rendered from the edited HTML.

**Design tokens:** use the DESIGN.md frontmatter:
- colours: `primary #2d4cd7`, mint secondary, peach tertiary;
- fonts: Plus Jakarta Sans for headings, Inter for body.

Most screens' code uses these values. The DESIGN.md prose mentions a lighter `#4f6bf5`; we keep it only as the glow/gradient tint, so there is one primary blue.

**Inconsistencies to fix while building (not copy):**
- Logo differs per screen (shield, sparkle, scales, none) → pick **one**.
- Emergency red differs (`#ef4444`, `#dc2626`, `#ba1a1a`) → pick **one**.
- On Home the Emergency button dials 112 directly; elsewhere it opens the Emergency screen → **always open the Emergency screen** (it shows 112, 181 and 15100).
- The Out-of-Scope screenshot shows a broken render (icon names as text). The design intent is clear; RN will use `@expo/vector-icons`.
- Home badge shows garbled text ("RKLES").

**Text that breaks plan rules ("never show features that aren't built or claims that aren't true"). To remove or reword:**

| Screen | Text | Problem |
| --- | --- | --- |
| Welcome | "Speak or type" | No voice in v1 |
| Home | "3 Documents Prepared" | No document drafting |
| My Chats | "End-to-end encrypted" | Untrue (§6.13) |
| My Chats | "AI Document review attached", "Statutory notice drafted", "Clause 8.2 found", "Archived" tab | Not built |
| Profile | "GDPR & DPDP Compliant", "Zero-Knowledge Session Active", "No PII Stored", "Encrypted Device ID" | Compliance badge / untrue claims |
| Profile | "Hindi & Telugu (Coming soon)", language picker | Unbuilt feature |
| Profile | "password-protected ZIP" | We export plain JSON (→ 0003) |
| Emergency | "don't need mobile balance", "India Telecomm Act", "Verified Indian Statutory Networks" | Unverified claims; keep only what we verify |
| Login | "encrypted in transit and at rest" | ✅ True with our design; keep |

**Mock legal content:** the Answer, My Chats and Out-of-Scope screens contain specific acts, section numbers and a state legal-aid phone number. These are **design placeholders, not verified law**. They will not be copied into code, prompts, tests or eval data. The Out-of-Scope screen also cites a specific section, which the plan's out-of-scope rule forbids.

**Still to design** (built in the same style during Phase 6):
- the animated "thinking" state;
- the "Edit details" view on Confirmation;
- the Help screen;
- the feedback consent checkbox.

---

## 11. Risks

| Risk | Impact | Plan |
| --- | --- | --- |
| **Free-tier limits** (Gemini requests/day, Supabase 500 MB, Groq) change often | Demo breaks under load | ~3 AI calls per question, ~4 per follow-up; check current limits in Phase 1; per-IP rate limit; Groq fallback; degraded retrieval mode (§4.3) |
| **Supabase free projects pause after ~1 week idle** | Demo is down when a recruiter opens it | Resume in the dashboard before demos; note in README |
| **Supabase's built-in email sender** is for testing, with low limits | Login emails don't arrive for real users | Check in Phase 1; if needed, propose a free SMTP sender before Phase 11 (→ 0002) |
| **PDF quality**: scanned pages (no text layer), two-column layouts, footnotes, amendment notes inside the text | Wrong or merged sections | `data/processed/` review step; prefer India Code HTML where it exists; no OCR in v1 (future scope) |
| **Section splitting is fragile**: heading formats differ by act | Missing or merged chunks | Per-source parser config; count sections and compare with the act's table of contents |
| **State documents may be in Marathi or Telugu**, not English | Can't ingest in v1 | Use official English versions only; record gaps in `SOURCES.md` |
| **Laws change** (Labour Codes and their rules being notified; state land-records reforms) | Outdated answers | `last_verified` per source; "as of" date on every answer; verify commencement status when collecting data |
| **Deadlines / limitation periods** are numbers LLMs often invent | Harmful wrong advice | Deadlines only from a retrieved chunk; eval cases check this |
| **"7/12 extract" and other local terms** may tokenise badly in Postgres full-text (the `/`) and have synonyms (satbara) | Keyword search and glossary hits miss them | `data/glossary.json` with synonyms; tested in Phase 8 |
| **Glossary too broad** (common words added as "legal terms") | Irrelevant chunks pass the relevance gate | Only specific multi-word or local legal terms; reviewed with eval out-of-scope cases |
| **Wrong topic-change detection** on follow-ups | Answer about the old topic, or a needless re-confirmation | Topic-change cases in the eval set; re-confirmation is the safer error |
| **Name stripping is imperfect** without a large model | Some names reach Gemini | Regex + JS NLP; input box asks users not to include names; log no stories |
| **Free-tier terms vs. a real launch.** Google's free-tier terms say not to submit personal or sensitive information. Even with PII stripped, a legal problem is sensitive. | Fine for learning and demos; not for real public users | Before a public launch, move to the paid Gemini tier, where prompts aren't used for training. This needs your approval because it costs money. |
| **Prompt injection**: user text tries to override instructions | Off-rules output | User text wrapped as data in prompts; output schema + citation check still apply |
| **Latency**: 2–3 sequential AI calls | 5–10 s waits | Animated thinking state; parallel vector + keyword search |
| **Correct section, wrong reading** (e.g. who counts as a "worker" vs "employee") | Subtle wrong answers | Retrieve definition sections too; eval key points cover it |

---

## 12. Phase 1 checks (done 2026-11-03, against official docs)

| Check | Result | Effect |
| --- | --- | --- |
| Embedding model | `gemini-embedding-2` is current. Supports 128–3,072 dimensions; recommended 768, 1,536 or 3,072. **Auto-normalises reduced dimensions.** No `task_type`; uses text prefixes instead. 8,192-token input limit. | §6.12 rewritten; → 0011. (The older `gemini-embedding-001` has task types, needs manual normalising, and a 2,048-token limit.) |
| Gemini SDK | `@google/genai` (v2.32.0). It has `models.generateContent` with `responseMimeType` + `responseJsonSchema`, `models.embedContent` with `outputDimensionality`, and the newer Interactions API. | The text-model ID and which API style to use are chosen in Phase 3. Current stable Flash-class models include `gemini-3.6-flash` and `gemini-3.5-flash-lite`. |
| Gemini free-tier limits | **Not published in the docs.** They're shown per account at aistudio.google.com/rate-limit. From your account (2026-11-03): **`gemini-embedding-2`: 100 requests/min, 30,000 tokens/min, 1,000 requests/day.** Text models: full Flash models (`gemini-3.6-flash` etc.) **5 requests/min, 20/day**; `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite` **15 requests/min, 500/day**. | Ingestion is throttled to stay under the per-minute token limit, and can resume where it stopped, skipping chunks already embedded. Ingestion and live questions share the 1,000/day embedding budget. Text model is `gemini-3.5-flash-lite` (→ 0013). |
| Live check (`npm run check:services`, 2026-11-03) | ✅ `gemini-embedding-2` returned 768 dimensions with **vector length 1.0000**, confirming auto-normalisation. ✅ Supabase Postgres 17.11 + pgvector 0.8.2. Groq not configured yet. | Decision 0011 confirmed in practice. |
| Gemini free-tier data use | The terms (effective 2026-03-23) say free-tier prompts and responses are used to improve Google products, may be read by human reviewers, and: "Do not submit sensitive, confidential, or personal information to the Unpaid Services." | Confirms decision 0001. New launch risk in §11. |
| Groq | Free limits are shown only in your account. The docs list no embedding models. | Groq stays an LLM-only backup (§6.11). |
| Supabase free plan | 500 MB DB, 2 active projects, **paused after 1 week of inactivity**, 50,000 auth users per month. | As planned. |
| Supabase email | The built-in sender only delivers to **your project team's addresses**, at **2 emails/hour**, and is not for production. | Login works for you while testing; a custom SMTP sender is needed before real users (Phase 11, → 0002). |
| Expo | Latest SDK is **58** (React Native 0.88, React 19.3), which needs **Node ≥ 22.13**. npm workspaces are supported with no Metro config from SDK 52. Monorepos must have exactly one React and one React Native version. | Upgraded to Node 26.13.0 (current LTS) with nvm-windows. → 0012. |
| pgvector | HNSW indexes on `vector` support up to 2,000 dimensions; 768 fits. | As planned. |

---

## 13. Resolved questions

All Phase 0 questions are answered: see [decisions/README.md](decisions/README.md). Still open, by design:
- Hosting (Phase 6, → 0006).
- Retention period for guest feedback snapshots (Phase 11, → 0004).
