# Lawable

A mobile-first legal help assistant for India. Describe a legal problem in plain English; Lawable asks a few follow-up questions, finds the relevant sections of Indian law, and answers in four parts: your situation, the laws that apply (with sources), your next steps, and how to get a lawyer or free legal aid.

It uses **RAG (Retrieval-Augmented Generation)**: answers are written only from retrieved official law text, and every citation is checked against what was retrieved.

> Lawable gives legal information, not legal advice.

**Version 1 scope:** Indian law, English, four areas: worker/labour issues, land issues (Maharashtra and Telangana), women at work (POSH Act), and corporate employee issues.

**Status (in progress):** a working demo slice ([decision 0015](docs/decisions/0015-demo-slice.md)). The Code on Wages, 2019 is ingested (69 sections, 77 chunks, embedded in pgvector). In the app you can ask a question and get a four-part answer whose citations are checked against our database; unrelated questions are refused by a measured relevance threshold. Not built yet: the POSH Act, login, follow-ups, PII screening, hosting. See [docs/plan.md](docs/plan.md) for the build plan and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it works.

## Repository

| Folder | What's in it |
| --- | --- |
| `app/` | Expo (React Native + TypeScript) mobile app |
| `server/` | Node + Express (TypeScript) API: the RAG pipeline |
| `shared/` | zod schemas and types used by both app and server |
| `data/` | Official law documents and the source list |
| `eval/` | Evaluation questions and scores |
| `design/` | Google Stitch screen designs (reference only) |
| `docs/` | Plan, architecture, decision records |

## Run it locally

Requirements: Node 26 (`nvm use` reads `.nvmrc`), and free accounts for Google AI Studio and Supabase (Groq optional).

```bash
npm install                                  # installs app, server and shared together

cp server/.env.example server/.env           # then fill in your keys
# Supabase → SQL Editor: run server/db/migrations/0001_enable_pgvector.sql
npm run check:services                       # confirms Gemini, Supabase (and Groq) work

npm run server                               # prints the URL your phone should use
cp app/.env.example app/.env                 # set EXPO_PUBLIC_API_URL to that URL
npm run app                                  # scan the QR code with Expo Go
```

The phone and laptop must be on the same network (a phone's Personal Hotspot also works).

**Physical iPhone:** Expo Go requires the same free Expo account on both sides.
- Sign in on the laptop with `npx expo login --no-browser`, then check with `npx expo whoami`.
- Sign in on the iPhone from Expo Go's account icon.
- Restart `npm run app` after signing in.
- When asked, allow Expo Go to use the **Local Network**.

**Windows firewall:** allow Node.js through. If the network is marked *Public*, either allow Node on Public networks or mark your own network (or hotspot) as *Private*.

**Run `npm run app` from the repo root.** It starts Expo inside `app/`. Running `npx expo start` in the repo root starts Expo in the wrong folder, and the phone shows "There was a problem running the requested app".

Free Supabase projects pause after a week without activity. Resume yours from the Supabase dashboard before a demo.
