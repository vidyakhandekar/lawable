// Step 1 of answering: RETRIEVE the law chunks closest in meaning to the
// question, then keep only the ones that are relevant enough (the "relevance
// gate", decision 0010 and ARCHITECTURE §4.3).
//
// Demo slice (decision 0015): vector search only. Keyword search, the
// glossary-term rule and RRF ranking come in Phase 8. There is also no query
// builder yet (§6.6), so we embed the user's question as typed.

import type { Area } from "@lawable/shared";

import type { Clients } from "../clients";
import { embedOne, embeddingText } from "../llm/gemini";

// THE RELEVANCE THRESHOLD (called T in the docs).
// Cosine similarity says how close in meaning two texts are: 1 = same meaning,
// around 0 = unrelated. Every chunk whose similarity to the question is below
// this number is thrown away, and if NOTHING is left we say "out of scope"
// instead of letting the model answer from law that doesn't fit the question.
//   - Too high: real questions get "we can't help" (missed answers).
//   - Too low: unrelated questions get an answer built on the wrong law.
// MEASURED 2026-12-03 (decision 0010), Code on Wages only, area "worker",
// 6 in-scope + 6 out-of-scope questions:
//   in-scope best scores:     0.653 – 0.718 (all found the right section)
//   out-of-scope best scores: 0.480 – 0.585 (divorce, land wall, FIR, rent, …)
// T sits roughly halfway across the gap. A small sample: re-measure whenever
// a new law is ingested, and properly with the eval set in Phase 10.
export const RELEVANCE_THRESHOLD = 0.62;

// How many chunks to fetch and, at most, send to the model. 6 is enough for the
// main section plus a definition and a procedure; more costs tokens and makes
// it likelier the model cites a marginal section (ARCHITECTURE §7). With vector
// search only, "take the top 6, then gate" gives the same result as "take the
// top 20, gate, then keep 6", so we just ask the database for 6.
export const MATCH_COUNT = 6;

// One chunk as the rest of the pipeline sees it. Everything except
// `similarity` is copied from the chunks table, so later steps can fill the
// answer's act name, section and link from OUR data, never from the model.
export type RetrievedChunk = {
  id: string;
  actName: string;
  section: string;
  sectionHeading: string;
  part: number;
  partCount: number;
  text: string;
  sourceUrl: string;
  similarity: number;
};

// The row shape returned by the match_chunks_vector SQL function (migration 0002).
type MatchRow = {
  id: string;
  act_name: string;
  section: string;
  section_heading: string;
  part: number;
  part_count: number;
  text: string;
  source_url: string;
  similarity: number;
};

// Returns the chunks that passed the gate, best first. An empty list means
// "nothing relevant": the caller turns that into an out-of-scope reply.
export async function retrieve(clients: Clients, question: string, area: Area): Promise<RetrievedChunk[]> {
  // 1 embedding request. The "query" prefix matters: stored chunks were
  // embedded with the "document" prefix (decision 0011); mixing them up
  // quietly lowers every score.
  const embedding = await embedOne(clients.ai, embeddingText.query(question));

  const { data, error } = await clients.supabase.rpc("match_chunks_vector", {
    // pgvector reads a vector from text like "[0.1,0.2,…]", which is exactly
    // what JSON.stringify gives for an array of numbers.
    query_embedding: JSON.stringify(embedding),
    match_count: MATCH_COUNT,
    filter_area: area, // only chunks whose `areas` include the user's area
    filter_states: null, // null = no state filter; the demo doesn't ask for the user's state yet
  });
  if (error) {
    const hint = error.code === "PGRST202" ? " (run server/db/migrations/0002_sources_and_chunks.sql first)" : "";
    throw new Error(`match_chunks_vector failed: ${error.message}${hint}`);
  }

  return (data as MatchRow[])
    .filter((row) => row.similarity >= RELEVANCE_THRESHOLD)
    .map((row) => ({
      id: row.id,
      actName: row.act_name,
      section: row.section,
      sectionHeading: row.section_heading,
      part: row.part,
      partCount: row.part_count,
      text: row.text,
      sourceUrl: row.source_url,
      similarity: row.similarity,
    }));
}
