-- 0002: tables for ingested law (ARCHITECTURE.md §8, decisions 0003 and 0014).
-- Run once in Supabase → SQL Editor, after 0001.

-- One row per official document (mirrors data/sources.json).
create table public.sources (
  id              text primary key,
  title           text not null,
  act_number      text,
  doc_type        text not null check (doc_type in ('act', 'rules', 'procedure_guide')),
  areas           text[] not null check (
                    cardinality(areas) > 0
                    and areas <@ array['worker', 'land', 'women_at_work', 'corporate']
                  ),
  state           text not null check (state in ('central', 'MH', 'TS')),
  url             text not null,
  catalogue_url   text,
  publisher       text,
  sha256          text not null,       -- fingerprint of the exact file ingested
  date_downloaded date not null,
  text_as_on      date,                -- "as on" date printed in the document
  in_force_note   text,
  last_verified   date,                -- when we last confirmed the law is current
  updated_at      timestamptz not null default now()
);

-- One row per searchable piece of law: a section, or one part of a long section.
create table public.chunks (
  id              text primary key,    -- e.g. code-on-wages-2019-s17
  source_id       text not null references public.sources (id) on delete cascade,
  act_name        text not null,
  section         text not null,       -- as printed: "17", "12A"
  section_heading text not null,
  chapter         text,
  part            int  not null default 1,
  part_count      int  not null default 1,
  text            text not null,       -- the law's own words (what the answer quotes)
  embed_text      text not null,       -- what the embedding model saw (decision 0011)
  embed_text_hash text,                -- sha256 of embed_text when embedded; lets ingest resume
  embedding       extensions.vector(768),  -- null until embedded
  -- Copied from the source so search can filter without a join:
  areas           text[] not null,
  state           text not null,
  doc_type        text not null,
  source_url      text not null,
  last_updated    date,
  -- Keyword search (used from Phase 8): words from the heading and the text.
  fts             tsvector generated always as (
                    to_tsvector('english', section_heading || ' ' || text)
                  ) stored,
  updated_at      timestamptz not null default now()
);

-- HNSW: an approximate nearest-neighbour index, so vector search doesn't have
-- to compare the query with every row. vector_cosine_ops = cosine distance.
create index chunks_embedding_hnsw on public.chunks
  using hnsw (embedding extensions.vector_cosine_ops);
create index chunks_areas_gin  on public.chunks using gin (areas);  -- areas && array[...]
create index chunks_fts_gin    on public.chunks using gin (fts);    -- keyword search
create index chunks_state      on public.chunks (state);
create index chunks_source_id  on public.chunks (source_id);

-- Row Level Security on, with no policies: the public (publishable) key can't
-- read or write these tables. Only the server's secret key (service_role) can.
alter table public.sources enable row level security;
alter table public.chunks  enable row level security;
revoke all on public.sources, public.chunks from anon, authenticated;

-- Vector search used by `npm run search` (Phase 2). Hybrid search comes in Phase 8.
-- Returns the closest chunks with their cosine similarity (1 = same direction).
create or replace function public.match_chunks_vector(
  query_embedding extensions.vector(768),
  match_count     int     default 5,
  filter_area     text    default null,
  filter_states   text[]  default null
)
returns table (
  id              text,
  act_name        text,
  section         text,
  section_heading text,
  part            int,
  part_count      int,
  text            text,
  source_url      text,
  similarity      float
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select c.id, c.act_name, c.section, c.section_heading, c.part, c.part_count, c.text, c.source_url,
         1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  where c.embedding is not null
    and (filter_area is null or c.areas && array[filter_area])
    and (filter_states is null or c.state = any (filter_states))
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

revoke execute on function public.match_chunks_vector from public, anon, authenticated;
grant execute on function public.match_chunks_vector to service_role;
