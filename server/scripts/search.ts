// npm run search -- "my employer hasn't paid me"            (top 5, all areas)
// npm run search -- "my employer hasn't paid me" --area worker --k 10
// Embeds the query (1 embedding request) and prints the closest chunks with
// their cosine similarity. No text model is called.
//
// There is no relevance threshold here yet: T is chosen in Phase 3 by looking
// at these scores for in-scope and out-of-scope questions (decision 0010).

import { parseArgs } from "node:util";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import { AreaSchema } from "@lawable/shared";

import { getServicesConfig } from "../src/config";
import { embedOne, embeddingText } from "../src/llm/gemini";

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { area: { type: "string" }, k: { type: "string", default: "5" } },
});
const query = positionals.join(" ").trim();
if (!query) {
  console.error('Usage: npm run search -- "your problem in plain words" [--area worker] [--k 5]');
  process.exit(1);
}
const area = options.area === undefined ? null : AreaSchema.parse(options.area);
const k = Number(options.k);

const config = getServicesConfig();
const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

// Queries get the "query" prefix; stored chunks were embedded with the
// "document" prefix. Mixing them up quietly lowers every score.
const embedding = await embedOne(ai, embeddingText.query(query));

const { data, error } = await supabase.rpc("match_chunks_vector", {
  query_embedding: JSON.stringify(embedding),
  match_count: k,
  filter_area: area,
});
if (error) {
  const hint = error.code === "PGRST202" ? " → run server/db/migrations/0002_sources_and_chunks.sql first" : "";
  console.error(`❌ ${error.message}${hint}`);
  process.exit(1);
}

type Match = { id: string; act_name: string; section: string; section_heading: string; part: number; part_count: number; text: string; similarity: number };
const matches = data as Match[];

console.log(`\n🔎 "${query}"${area ? ` (area: ${area})` : ""}\n`);
if (matches.length === 0) console.log("No chunks found. Has npm run ingest:embed been run?");
for (const [i, m] of matches.entries()) {
  const part = m.part_count > 1 ? ` (part ${m.part}/${m.part_count})` : "";
  const preview = m.text.replace(/\s+/g, " ").slice(0, 160);
  console.log(`${i + 1}. ${m.similarity.toFixed(3)}  ${m.act_name}, section ${m.section}: ${m.section_heading}${part}`);
  console.log(`   ${preview}${m.text.length > 160 ? "…" : ""}\n`);
}
