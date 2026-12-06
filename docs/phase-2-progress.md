# Lawable: progress since the Expo app worked

*Status report, 4 November 2026. Covers everything after the Phase 1 phone test, which is most of Phase 2 so far.*

## Where we are, in one paragraph

Phase 1 is finished: the app opened on the iPhone and talked to the server. Phase 2 is about putting real law into the system so it can be searched by meaning. So far one law, the **Code on Wages, 2019**, has been downloaded from the official government site, checked, and split into 77 clean, citable pieces called chunks. The second law, the **POSH Act, 2013**, is waiting because the government website keeps timing out. Nothing has been sent to the AI or stored in the database yet. The next step is for you to review the chunks.

## 1. Finishing Phase 1

- **What caused the iPhone problems.** Getting the app onto the iPhone needed three fixes, now written into the README:
  - the same free Expo account signed in on both the laptop and the phone;
  - Windows Firewall allowing Node;
  - starting the app from the right folder.
- **The text model.** Your free-tier limits showed that the full Gemini Flash model allows only 20 requests a day, about 7 questions. So we chose **Gemini 3.5 Flash-Lite**, which allows 500 a day, about 170 questions. This is decision 13.
- **Moved off OneDrive.** The project now lives in `C:\dev\lawable`. The OneDrive copy is old and can be deleted.
- **A note for future chats.** A file called `CLAUDE.md` was added to the project. Any new Claude chat reads it automatically to learn the rules, such as "teach as you build" and "never invent laws", and where the project stands.

## 2. Finding the laws (sources)

- **Code on Wages, 2019: done.**
  - Downloaded from India Code, the government's official site for laws.
  - It's a clean text PDF made from Word, with the text "as on 21 November 2025".
  - Its digital fingerprint (a SHA-256 hash) was recorded, so we can always prove which file we used.
  - Its own footnote confirms most of it came into force on **21 November 2025** (notification S.O. 5322(E)).
  - It replaced four older wage laws. Those old laws must **not** be added.
- **POSH Act, 2013: waiting.**
  - India Code returned "504 Gateway Time-out" errors all evening.
  - The Ministry of Women and Child Development does publish a copy, but we **rejected it**. It's a scan of the 2013 newspaper-style Gazette, with text guessed by OCR software, and the guesses are wrong in dangerous ways: subsection "(1)" was read as "(/)" and "(7)", and "Chapter I" as "Chapter J". A wrong subsection number would become a wrong legal citation.
  - The plan is to retry India Code at a quieter time.
- **Record keeping.** Every source, and every rejected file with its reason, is recorded in `data/SOURCES.md`, with a machine-readable copy in `data/sources.json`.

## 3. A design change: one law, several areas (decision 14, approved)

The Code on Wages matters to both factory workers and office employees. Originally each piece of law could belong to only one area, which would have hidden it from one of those two groups. Now each piece has a **list** of areas. The Code on Wages is tagged "worker" and "corporate"; the POSH Act will be tagged "women at work".

## 4. Studying the document before writing code

Before building the parser, Claude read the extracted text of the Code on Wages to learn its real format. It found six things a simple approach would get wrong:

1. **The table of contents comes first** and lists every section heading, so the parser has to skip it or every section would appear twice.
2. **A typo in the official PDF:** section 39 is printed as "39 .Time limit", with a space before the full stop.
3. **Section 47's heading runs onto a second line.**
4. **A line in the middle of the text starts with "47"** but isn't a section; it's the end of a wrapped sentence. The fix: sections must appear in order, so a stray number is ignored.
5. **Footnotes at the bottom of a page** hold commencement dates. They're saved as information about the source, not mixed into the law's text.
6. **The act ends before a "Statement of Objects and Reasons".** That's the government's explanation, not law, so the parser stops there.

## 5. The parser (built)

The parser works in three steps, each in its own small file:

1. **Extract** (`extract.ts`): pulls the raw text out of the PDF.
2. **Structure** (`structure.ts`): removes page numbers and footnotes, finds every section, its heading and its chapter.
3. **Chunk** (`chunk.ts`): makes one chunk per section.
   - Sections longer than about 3,000 characters (about 800 tokens) are split, but only at natural legal boundaries: first at subsections, then at lettered clauses like (a), (b), (c), with each clause kept together with its own "Provided that" exceptions.
   - Each chunk gets a header naming the act, chapter and section, so the AI always knows where a piece of text came from.

The results go to `data/processed/worker/code-on-wages-2019.json`. You run it with `npm run ingest:parse`. It is free, and makes no AI calls.

**Results:**
- All **69 of 69 sections** found, matching the act's own table of contents exactly.
- **77 chunks**: 64 sections fit whole, and 5 long sections were split into 13 pieces.
- A typical chunk is about 850 characters, roughly 200 words.
- Embedding everything will take about 22,000 tokens. That's under one minute's free allowance, and about 8% of the day's requests.

**Two bugs were caught by reading the output and fixed:**
- A sentence like "under sub-section (3) of section 21", broken across two lines, had been mistaken for a new subsection (3).
- The definition of "wages", one of the most important definitions, had been separated from its own "Provided that" exception.

The lesson: counting checks the structure, but only reading checks the meaning.

## 6. The database tables (written, not yet run)

The file `0002_sources_and_chunks.sql` creates:
- a **sources** table, with one row per official document;
- a **chunks** table, with one row per piece of law, including its 768-number embedding.

It also adds:
- a fast **vector index** (called HNSW), so a search doesn't compare against every row;
- an index for the **areas** filter;
- a column ready for **keyword search** later, in Phase 8;
- a **search function** that returns the closest pieces of law with a similarity score.

Everything is locked so only the server can read it, never the public app.

## 7. What's next

1. **You:** review a few chunks in the JSON file against the PDF. Good ones to check: section 17 (time limit for paying wages), the "wages" definition in section 2, section 45 (how to file a claim), and the last section, 69.
2. **You:** run migration 0002 in the Supabase SQL Editor.
3. **Claude:** build the embedding step. It turns each chunk into 768 numbers, stays within the free limits, and can resume if it stops.
4. **Claude:** build a small search tool, so you can type a problem like "my employer hasn't paid me" and see which sections come back, with their similarity scores.
5. **Later:** add the POSH Act when India Code responds, using the same commands.
