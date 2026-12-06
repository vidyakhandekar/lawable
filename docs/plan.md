# Lawable – Build Plan for Claude Code

Lawable is a mobile-first, RAG-based legal help assistant for India. Give this whole document to Claude Code as the project brief. The developer is new to RAG and AI, so Claude Code must teach while it builds (see the first section).

## Instructions for Claude Code (Read First)

- I am learning RAG through this project. Before building each part, explain in simple words what it is, why we need it, and what alternatives exist.
- After building each part, add a short `LEARNING.md` entry: what was built, the key concept, and one likely interview question with its answer.
- Explain every important number you choose (chunk size, top-k, similarity threshold) and why.
- Build in small steps. Stop after each phase so I can run and understand it before moving on.
- Use JavaScript/TypeScript only. No Python.
- Use only free tiers. Never add a paid service without asking.
- Never invent laws or section numbers, in code comments, test data or prompts.

## Product Summary

- **What it does:** a user describes a legal problem in plain English. Lawable asks 2–3 follow-up questions, finds the relevant laws, and answers in a fixed four-part format.
- **Answer format:** 1) Your Situation, 2) Laws That Apply (act + section + source link), 3) Your Next Steps (numbered, with who to approach, documents and deadlines), 4) Getting a Lawyer (when, plus free legal aid).
- **Always shown:** "This is legal information, not legal advice" and "Based on law as of \[date\]".
- **Version 1 scope:** Indian law, English only, four areas:
  1. Worker / labour issues
  2. Land issues (Maharashtra and Telangana only)
  3. Women at work (workplace harassment, POSH Act)
  4. Corporate employee issues (salary, resignation, notice period, PF, gratuity)
- **Users:** anonymous by default, optional login to save chats.

## Why Lawable

- Most people in India don't know their legal rights, and lawyers are expensive or hard to reach.
- Lawable explains the law in plain words and gives practical next steps, so people know what to do before, or instead of, paying a lawyer.
- RAG fits well because legal answers must stay grounded in the actual text of the law, not the model's memory.
- What sets it apart from existing legal apps: follow-up questions before answering, step-by-step guidance, exact source citations, and emergency help first.
- Purpose: a portfolio project for a switch to a product-based (MAANG) company, and a real product to launch if it goes well.

## Target Users (Version 1 Personas)

| Persona | Typical problems | Design needs |
| --- | --- | --- |
| Worker / labourer | Unpaid wages, overtime, unsafe conditions, sudden termination | Very simple language, budget Android phones |
| Landowner / farmer (Maharashtra, Telangana) | Encroachment, boundary disputes, land record (7/12 extract) errors, mutation | State-specific answers, clear office-by-office steps |
| Woman at work | Workplace sexual harassment, Internal Committee complaints, retaliation | Privacy, safety, reassurance, emergency help visible |
| Corporate employee | Unpaid salary, forced resignation, notice period disputes, gratuity, PF, bonds in offer letters | Precise answers fast; contract terms matter (many are not "workmen" in law) |

Long-term goal: every kind of person and every kind of legal problem. The design keeps each area's data separate, so a new area means adding data, not rebuilding the system.

## User Journey

1. Open the app. No sign-up needed. Emergency Help is always at the top.
2. Pick one of four category cards, or type the problem in your own words.
3. Lawable reads the story and extracts the key facts.
4. Lawable shows what it understood ("Your neighbour has built on part of your land in Pune, Maharashtra. Is that correct?") so the user can fix mistakes.
5. It asks 2–3 quick follow-up questions, only for missing key facts, for example which state, how long it has been happening, and whether there is anything in writing.
6. It shows the four-part answer with sources and the "as of" date.
7. The user can ask follow-ups in the same chat, give feedback, or log in to save the chat.

## Key Decisions and Why

| Decision | Why |
| --- | --- |
| Start with Indian law only | Focus; lots of official public material |
| English first, multilingual later | Most Indian laws are written in English; get quality right first |
| Four areas, not all law | Legal answers must be accurate; a small set is testable |
| Land: Maharashtra and Telangana only | Every state has its own land laws; all 36 states and UTs would take months |
| Ask follow-up questions before answering | Better accuracy, especially because state matters |
| Mobile-first with React Native | Most users are on phones; developer already knows React Native |
| Node.js backend, no Python | Developer's background is JavaScript; fewer moving parts while learning |
| Free tiers only, cloud models | Learning budget is zero; laptop (8 GB RAM, 2 GB GPU) can't run local models well |
| One chunk per law section | Answers can cite the exact section |
| Hybrid search (vector + keyword) | Legal terms like "7/12 extract" need exact matching |
| Anonymous by default, optional login | Legal problems are personal; builds trust |
| Manual data collection first | Learn what clean data looks like before automating |
| Written feedback with reason tags, not thumbs | A thumbs-down may mean "law isn't on my side", not "wrong answer" |
| Prototype covers all four areas | Developer wants a complete demo, not a one-area slice |

## Tech Stack (All Free Tier)

| Layer | Choice | Why |
| --- | --- | --- |
| Mobile app | React Native with Expo (TypeScript) | Developer knows React Native; one codebase for Android and iOS |
| Backend | Node.js + Express (TypeScript) | Same language as the app |
| AI model (LLM) | Google Gemini API free tier (Groq as backup) | Free, good quality, no local GPU needed |
| Embeddings | Gemini embedding model, free tier | Free, works from Node |
| Database + vector search | Supabase (Postgres + pgvector + full-text search) | One free database for vectors, keyword search, chats and feedback |
| RAG helpers | LangChain.js (optional, only where it simplifies) | Learn the basics by hand first |
| PDF text extraction | pdf-parse (Node) | Stays in JavaScript |

The developer's laptop has 8 GB RAM and a 2 GB GPU, so no local models. Free-tier limits change, so check them during setup.

## How Lawable Works (The RAG Pipeline)

Two separate flows.

**A. Ingestion (run once, and again when laws change)**

1. Load the law documents (PDF or HTML) from `data/raw/`.
2. Extract and clean the text.
3. Split by legal structure: one chunk per section. Very long sections are split by subsection.
4. Tag every chunk with metadata: act name, section number, area, state (or "central"), source URL, last updated date.
5. Create an embedding for each chunk.
6. Store chunk text, metadata and embedding in Supabase.

**B. Answering a question**

1. **Safety check:** look for emergency signals (violence, threats, eviction happening now). If found, show emergency help first.
2. **Understand:** the LLM pulls out key facts as JSON: area, state, who is involved, what happened, how long ago, documents available.
3. **Confirm and ask:** show the user what Lawable understood. Ask up to 3 follow-up questions only for missing key facts.
4. **Privacy:** strip names, phone numbers, emails and addresses before sending text to the LLM.
5. **Search query:** turn the facts into a short search query.
6. **Hybrid retrieval:** vector search plus keyword search, filtered by area and state. Merge the results.
7. **Scope check:** if no chunk passes the relevance threshold, go to the out-of-scope flow.
8. **Generate:** the LLM writes the four-part answer using only the retrieved chunks, citing each section.
9. **Verify citations:** every section cited must exist in the retrieved chunks. Otherwise remove it or regenerate.
10. **Return** the answer with sources and the "as of" date.

## Data Sources for Version 1

Collect official sources only. Store each file in `data/raw/<area>/` and record it in `data/sources.json` with title, URL, state and date downloaded. Claude will provide a verified link list as a separate doc.

- **Central laws:** India Code (indiacode.nic.in), the official repository of acts.
- **Labour:** the four Labour Codes (Wages; Industrial Relations; Social Security; Occupational Safety, Health and Working Conditions) and relevant procedure guides from the Ministry of Labour and Employment.
- **Women at work:** the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 (POSH) and its rules.
- **Corporate employees:** the Labour Codes' provisions on wages, gratuity and PF; Maharashtra and Telangana Shops and Establishments laws.
- **Land:** the Maharashtra Land Revenue Code, 1966 and Telangana's current land records law, from the state government and revenue department sites.
- **Procedures and legal aid:** NALSA and State Legal Services Authorities, labour department complaint processes, and state revenue department processes.

Verify each law is current before ingesting. Laws change.

## Safety Rules

- **Emergency first:** if the user mentions violence, threats or immediate danger, show 112 (emergency), 181 (women's helpline) and 15100 (NALSA free legal aid) before anything else.
- **No invented law:** the LLM may cite only sections present in the retrieved chunks.
- **Careful wording:** use "you may" and "you can apply for". Never promise outcomes.
- **Out of scope:** say "This area isn't fully covered yet", give general guidance (which type of law and where to go), and show free legal aid. Never cite specific sections for out-of-scope topics.
- **Disclaimer:** shown with every answer.

## Privacy (DPDP Act)

- Anonymous use by default. Guest chat memory lives only on the phone for that session.
- Optional login (phone OTP or email via Supabase Auth). Logged-in chats are stored encrypted.
- Clear consent at login: what is stored, why, and how to delete it.
- Users can delete all their data and download it.
- Strip personal details before sending text to any AI API, since free tiers may use prompts for training.
- Store the minimum. No analytics that identify users.

## Backend API

| Endpoint | Purpose |
| --- | --- |
| `POST /chat/understand` | Takes the user's story, returns extracted facts, the confirmation text and follow-up questions |
| `POST /chat/answer` | Takes confirmed facts and answers, returns the four-part answer with sources |
| `POST /chat/followup` | Answers a follow-up question using the conversation so far |
| `POST /feedback` | Saves a written review and reason tags |
| `GET /chats` | Lists saved chats (logged-in only) |
| `DELETE /chats/:id` and `DELETE /me` | Delete one chat or all user data |

## Database Tables (Supabase)

- **chunks:** id, text, embedding, act\_name, section, area, state, source\_url, last\_updated
- **sources:** id, title, url, area, state, date\_downloaded, version
- **chats:** id, user\_id, title, area, created\_at, encrypted\_messages
- **feedback:** id, chat\_id (optional), review\_text, reasons, created\_at

## Mobile App Screens

Follow the Stitch designs and the Lawable UI/UX Design Brief: Welcome, Home, Chat, Confirmation, Answer, Feedback, Emergency Help, Out of Scope, My Chats, Login and Profile & Privacy. Use the design system file from the Stitch export for colours and typography. Emergency Help is reachable from every screen.

## Evaluation

- Build `eval/questions.json` with about 50 test questions spread across the four areas. Each has the expected act and section, and the key points a correct answer must include.
- **Retrieval score:** did the expected section appear in the top results?
- **Answer score:** does the answer contain the key points, cite only retrieved sections, and use the four-part format?
- Add out-of-scope and emergency test cases.
- Write an `npm run eval` script that prints the scores, so every change can be measured.

## Phase 0: Architecture (Before Any Code)

Before writing code, Claude Code creates `docs/ARCHITECTURE.md` and walks me through it. Do not start Phase 1 until I approve it.

- A diagram (Mermaid) of the system: React Native app, Node backend, Gemini (LLM and embeddings), Supabase (pgvector, full-text search, auth, tables).
- Diagrams of the two flows: ingestion, and answering a question (safety check, understand, confirm, PII strip, hybrid retrieval, scope check, generate, citation check).
- Folder structure for the repo (`app/`, `server/`, `data/`, `eval/`, `design/`, `docs/`).
- Each component's job, its inputs and outputs, and why it was chosen.
- Open questions and risks (free-tier limits, PDF quality, keeping laws current).
- The Stitch screens are in `design/`. Use their images, HTML and `DESIGN.md` as the visual reference.

## Project Docs to Maintain

- `README.md`: what Lawable is, how to run it, screenshots.
- `docs/ARCHITECTURE.md`: created in Phase 0, kept updated.
- `docs/decisions/`: one short note per big decision (Supabase, chunk-per-section, hybrid search).
- `LEARNING.md`: updated after every phase.
- `data/SOURCES.md`: every law ingested, with official link and "as of" date.
- `eval/RESULTS.md`: scores after every change.

This build plan stays the master plan. Do not create a second planning doc that rewrites it.

## Build Phases

1. **Setup:** repo structure, Node backend, Expo app, Supabase project, environment variables. *Learn:* what each piece does.
2. **Ingestion with 2 documents** (the POSH Act and one Labour Code). *Learn:* chunking, embeddings, vector databases.
3. **Basic RAG answer** from the backend, tested with curl. *Learn:* retrieval, prompts, grounding.
4. **Four-part answer and citation check.** *Learn:* structured output, hallucination control.
5. **Understand, confirm and follow-up flow.** *Learn:* query rewriting, fact extraction.
6. **Mobile app screens** connected to the API.
7. **Add all four areas' data.** *Learn:* metadata filtering.
8. **Hybrid search.** *Learn:* why keyword search catches terms like "7/12 extract".
9. **Safety, out of scope and privacy.**
10. **Evaluation set and tuning.** *Learn:* measuring RAG quality.
11. **Login, saved chats, feedback, delete data.**

## Future Scope

- Multilingual support (Hindi and regional languages, then voice)
- All states for land law, and more areas (consumer, family, tenancy)
- Related case links (Indian Kanoon, Supreme Court)
- Web search fallback on trusted government sites (agentic RAG)
- Re-ranker for better retrieval
- Automated ingestion: scraping, OCR for scanned PDFs, weekly change checks
- Verified lawyer connect and business model

## Chunking and Retrieval Details

- **Chunking:** split by legal structure (act, chapter, section, subsection), never by a fixed word count. Each chunk carries act name and section number so the answer can cite it.
- **Long story handling:** never search with the user's whole story. First extract facts, then build a short query from them.
- **Hybrid search:** combine vector (meaning) search with keyword (full-text) search and merge results (for example with reciprocal rank fusion). Filter by area and state.
- **Re-ranker:** added later, once the basics work, to re-check the top results.
- Claude Code should explain and justify chunk size, top-k and the relevance threshold, and test them with the evaluation set.

## Follow-up Questions

- Ask at most 2–3 questions, only for facts that change the answer.
- Common ones: which state, how long it has been happening, written documents (contract, offer letter, 7/12 extract, salary slips), employer size or type.
- Show them as tappable chips with a Skip option.

## Conversation Memory

- Guests: chat memory stays on the phone for the current session, so follow-ups like "what if my employer refuses?" still make sense.
- Logged-in users: chats are saved encrypted, so they can come back days later.

## Feedback Design

- A written review box, plus quick reason options: Wrong information; Hard to understand; Didn't answer my question; Not the answer I hoped for; Helpful.
- "Not the answer I hoped for" separates unhappy users from actually wrong answers.
- Use "Wrong information" feedback to find and fix bad answers and add them to the evaluation set.

## Keeping Laws Updated

- Version 1: manual. When a law changes, re-download and re-ingest it.
- Every source stores its last-updated date, and every answer shows "Based on law as of \[date\]".
- Later: a weekly job checks India Code and official gazettes for changes and flags them for review.

## Design Direction

- Light, soft and aesthetic, never dark or corporate: soft sky or lavender blue as the main colour, mint for next steps and success, peach for gentle highlights, red only for Emergency Help.
- It should clearly feel like an AI product: subtle soft gradients, a sparkle icon on AI answers, and a gentle animated "thinking" state.
- One main job per screen, lots of white space, one logo and one Emergency button style everywhere.
- Never show features that aren't built (voice, document review, drafting) or claims that aren't true (compliance badges, "end-to-end encrypted").
- Designs come from Google Stitch, following the Lawable UI/UX Design Brief. Use the Stitch design system file for exact colours and fonts.

## Timeline

- **Days 1–2:** with Claude Code, get the full pipeline working end to end with a few documents (POSH Act and one Labour Code), plus basic screens.
- **Rest of week 1:** collect and ingest data for all four areas, hybrid search, four-part answers.
- **Weeks 2–3:** evaluation set, tuning, safety, privacy, login and feedback; start applying to companies around week 3–4.
- Why it can't all be done in 1–2 days: cleaning messy government PDFs, writing test questions with correct answers, tuning retrieval, and actually understanding the RAG decisions for interviews all take time. The code is the fast part.

## Interview Preparation

Be ready to explain, in your own words:

- What RAG is and why it suits legal answers better than a plain LLM
- Why chunks follow law sections, and the chosen chunk size and top-k
- Why hybrid search, and how results are merged
- How hallucinated sections are prevented (citation check)
- How accuracy is measured (retrieval score, answer score, eval set)
- How privacy is handled (PII stripping, encryption, DPDP consent, deletion)
- How the system scales to new areas and states
- What you would build next and why (agentic web search, re-ranker, multilingual)
