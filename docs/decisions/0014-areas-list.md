# 0014 – A document can belong to several areas (`areas text[]`)

- **Status:** Accepted, 2026-11-03
- **Changes:** decision 0003 / ARCHITECTURE §8. `sources.area` and `chunks.area` become `areas text[]`.

## Context
The Code on Wages, 2019 governs wages for both of these areas:
- `worker`: daily-wage and factory workers;
- `corporate`: salaried employees.

With a single `area` per chunk, tagging it `worker` would hide it from a corporate employee's search, which is filtered to `corporate`. The same will happen with the Code on Social Security (PF, gratuity) and the Shops and Establishments Acts.

## Decision
- `sources.areas` and `chunks.areas` are Postgres `text[]` arrays, each value one of the `Area` IDs in `shared/`.
- Search filters with "overlaps": `chunks.areas && array[<user's area>]`, backed by a GIN index.
- Raw files sit in one folder, by their **main** area (`data/raw/worker/aA2019-29.pdf`); the full list lives in `data/sources.json`.

## Consequences
- A chunk is stored once even if it serves several areas: no duplicate rows, and no duplicate embedding calls.
- Area tags are part of the source metadata. Changing them means re-running ingest for that source, but not re-embedding, because the vector doesn't depend on the tags.
