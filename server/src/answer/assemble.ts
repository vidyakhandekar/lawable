// Step 4 of answering: ASSEMBLE the final answer the app receives
// (ARCHITECTURE §6.9).
//
// The model gave us chunk IDs plus its own plain-language text. Here we fill
// in the act name, section number, heading and official link for each cited
// chunk from OUR database rows, never from the model, so the "Laws That Apply"
// list can only show law we really ingested.

import { AnswerSchema, type Answer, type CitedLaw } from "@lawable/shared";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ModelAnswer } from "./generate";
import type { RetrievedChunk } from "./retrieve";

// "Based on law as of …": the OLDEST last_updated date among the cited chunks.
// Oldest is the cautious choice: the answer is only as current as its least
// recently checked source. Null when none of the cited chunks has a date.
// (match_chunks_vector doesn't return last_updated, so we fetch it here.)
async function lawAsOnFor(supabase: SupabaseClient, chunkIds: string[]): Promise<string | null> {
  const { data, error } = await supabase.from("chunks").select("id, last_updated").in("id", chunkIds);
  if (error) throw new Error(`reading last_updated failed: ${error.message}`);
  const dates = (data as { id: string; last_updated: string | null }[])
    .map((row) => row.last_updated)
    .filter((date): date is string => date !== null)
    .sort(); // ISO dates (YYYY-MM-DD) sort correctly as plain text
  return dates[0] ?? null;
}

// `answer` must already have passed the citation check (every chunkId is in
// `chunks`) and must have at least one law; index.ts makes sure of both.
export async function assembleAnswer(supabase: SupabaseClient, answer: ModelAnswer, chunks: RetrievedChunk[]): Promise<Answer> {
  const chunksById = new Map(chunks.map((c) => [c.id, c]));

  // One card per section (gap G3). A long section is stored as several parts
  // (chunks), and the model may cite two parts of the same section, or the same
  // chunk twice. The user thinks in sections, so we merge those into one entry:
  // the first chunk's ID is kept and the summaries are joined.
  const lawsBySection = new Map<string, CitedLaw>();
  for (const law of answer.laws) {
    const chunk = chunksById.get(law.chunkId);
    if (!chunk) throw new Error("assembleAnswer was given a chunkId that was not retrieved");
    const key = `${chunk.actName}|${chunk.section}`;
    const existing = lawsBySection.get(key);
    if (existing) {
      if (!existing.plainSummary.includes(law.plainSummary)) existing.plainSummary += ` ${law.plainSummary}`;
      continue;
    }
    lawsBySection.set(key, {
      chunkId: chunk.id,
      actName: chunk.actName,
      section: chunk.section,
      sectionHeading: chunk.sectionHeading,
      sourceUrl: chunk.sourceUrl,
      plainSummary: law.plainSummary, // the only model-written field
    });
  }
  const laws = [...lawsBySection.values()];

  // Final safety net: the response must match the contract the app relies on
  // (shared/src/chat.ts). If it doesn't, this throws and the route returns a
  // 500 rather than sending the app something it can't display.
  return AnswerSchema.parse({
    kind: "answer",
    situation: answer.situation,
    laws,
    nextSteps: answer.nextSteps,
    lawyer: answer.lawyer,
    lawAsOn: await lawAsOnFor(
      supabase,
      laws.map((law) => law.chunkId),
    ),
  });
}
