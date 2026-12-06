# What we are building for the demo, in simple words

## The goal
By tomorrow, you can open Lawable on your iPhone, type a problem like *"my employer has not paid my salary for two months"*, and get a clear answer that is based on the real law, with links to the official source.

## How it works (the short story)
1. **You type a question** in the app.
2. **The app sends it to our server** (running on your laptop). The app never talks to Gemini directly, so our secret keys stay safe.
3. **The server searches the law.** It turns your question into numbers (an *embedding*) and finds the law sections whose numbers are closest. This is the "R" (Retrieval) in RAG.
4. **The server checks whether anything is really relevant.** If nothing is close enough, it says "this is outside what we can help with" instead of guessing.
5. **Gemini writes the answer, using only those sections.** It must point to the section it used (by its ID). This is the "G" (Generation) in RAG.
6. **The server double-checks the answer.** It fills in the act name, section number and link from *our* database, not from the AI. So the AI can't make up a section number.
7. **The app shows the answer** in the same design as your Stitch screens.

## Who does what

### You
- Run the database setup (migration 0002) in Supabase.
- Run `npm run ingest:embed`, which stores the Code on Wages in the database.
- Run one test search and send me the scores.
- Send me the India Code link for the POSH Act.
- Test the app on your phone and tell me what looks wrong.

### Backend agent (works only in `server/`)
Builds the "brain" of the answer: search the law, check relevance, ask Gemini, check the citations, send back the answer. It also makes a terminal command (`npm run ask`) so we can test without the phone.

### UI agent (works only in `app/`)
Builds the screens to match your Stitch designs: the Home screen (question box and legal area cards), the Answer screen (Situation, Laws, Next Steps, When to get a lawyer), the bottom tab bar, and the loading and error states. Until the backend is ready, it uses fake sample data so it isn't blocked.

### Me (main session)
- Wrote the plan and the "contract": one shared file saying exactly what the app sends and what the server returns. It lets both agents work at the same time without clashing.
- Checks both agents' work, connects them, tests the whole thing and explains each part to you.
- Then login (if time allows), GitHub, README and the LEARNING.md entry.

## What is NOT in this demo (and that's okay)
- Login only if time allows; no saved chats.
- No follow-up questions and no "confirm what I understood" step.
- No automatic removal of personal details yet. **So only type test questions, never real names, phone numbers or addresses.**
- Emergency, Help and Profile show "Coming soon".
- It works only while your laptop is running the server.

## What you'll be able to say in an interview
"I built a RAG pipeline over official Indian law: parse the PDFs into sections, embed them into pgvector, retrieve with a cosine relevance gate, generate a structured answer with Gemini, and verify every citation against the database, so the AI can't invent section numbers. It's shown in a React Native app."
