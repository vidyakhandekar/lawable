// npm run ingest:embed
// data/processed/<area>/<source>.json → Gemini embeddings → Supabase (sources + chunks).
// Uses API quota: one embedding request per chunk that is new or changed.
// Safe to stop and rerun: chunks already embedded with the same text are skipped.

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ApiError, GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ChunkSchema, SourcesFileSchema, type Chunk, type SourceEntry } from "@lawable/shared";
import { z } from "zod";

import { getServicesConfig } from "../../src/config";
import { embedOne } from "../../src/llm/gemini";

// Free tier for gemini-embedding-2 (ARCHITECTURE.md §10): 100 requests/min,
// 30,000 tokens/min, 1,000 requests/day. We aim for 80% of the per-minute limits
// because our token count is an estimate (≈4 characters per token).
const TOKENS_PER_MINUTE = 24_000;
const REQUESTS_PER_MINUTE = 80;
const MAX_ATTEMPTS = 5;

class DailyQuotaError extends Error {}

const DATA_DIR = resolve(import.meta.dirname, "../../../data");
const ProcessedFileSchema = z.object({
  source_id: z.string(),
  sha256: z.string(),
  chunks: z.array(ChunkSchema),
});

const config = getServicesConfig();
const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const throttle = createThrottle();

const sources = SourcesFileSchema.parse(JSON.parse(await readFile(join(DATA_DIR, "sources.json"), "utf8")));
let failed = false;
for (const source of sources) {
  console.log(`\n📄 ${source.title}`);
  try {
    await embedSource(source);
  } catch (error) {
    failed = true;
    console.error(`   ❌ ${(error as Error).message}`);
    if (error instanceof DailyQuotaError) break; // no point trying other sources today
  }
}
console.log(`\nEmbedding requests used this run: ${throttle.requestsMade()}`);
process.exit(failed ? 1 : 0);

async function embedSource(source: SourceEntry) {
  const path = join(DATA_DIR, "processed", source.areas[0]!, `${source.id}.json`);
  if (!existsSync(path)) {
    console.log("   ⏭️  skipped: not parsed yet (run npm run ingest:parse)");
    return;
  }
  const file = ProcessedFileSchema.parse(JSON.parse(await readFile(path, "utf8")));
  // The JSON must come from the exact PDF recorded in sources.json.
  if (file.sha256 !== source.sha256) {
    throw new Error("processed JSON was made from a different PDF than sources.json records. Rerun npm run ingest:parse.");
  }

  // 1. The source row (chunks reference it).
  const { file: _localPath, ...sourceRow } = source;
  await check(supabase.from("sources").upsert({ ...sourceRow, updated_at: new Date().toISOString() }), "saving source");

  // 2. What is already stored, so we only embed what is new or changed.
  //    This script always sets embedding and embed_text_hash together, so a
  //    non-null hash means "embedded from exactly this text".
  const { data: stored, error } = await supabase.from("chunks").select("id, embed_text_hash").eq("source_id", source.id);
  if (error) await check(Promise.resolve({ error }), "reading stored chunks");
  const storedHash = new Map((stored ?? []).map((row) => [row.id as string, row.embed_text_hash as string | null]));

  const todo = file.chunks.filter((chunk) => storedHash.get(chunk.id) !== sha256(chunk.embed_text));
  const todoIds = new Set(todo.map((chunk) => chunk.id));

  // 3. Write every chunk's text and metadata. Chunks that need a new vector get
  //    embedding = null, so search can never pair new text with an old vector.
  const rows = file.chunks.map((chunk) => ({
    ...chunkRow(chunk),
    ...(todoIds.has(chunk.id) ? { embedding: null, embed_text_hash: null } : {}),
  }));
  // Rows with and without the embedding columns must be sent separately: in one
  // upsert, a missing column would be set to null for every row.
  for (const group of [rows.filter((r) => todoIds.has(r.id)), rows.filter((r) => !todoIds.has(r.id))]) {
    if (group.length) await check(supabase.from("chunks").upsert(group), "saving chunks");
  }

  // 4. Remove chunks that no longer exist in the parsed file (e.g. after a parser fix).
  const currentIds = new Set(file.chunks.map((chunk) => chunk.id));
  const staleIds = [...storedHash.keys()].filter((id) => !currentIds.has(id));
  if (staleIds.length) await check(supabase.from("chunks").delete().in("id", staleIds), "deleting old chunks");

  console.log(`   ${file.chunks.length} chunks: ${file.chunks.length - todo.length} already embedded, ${todo.length} to embed, ${staleIds.length} old removed`);

  // 5. Embed one chunk per request, saving each vector as soon as it arrives.
  for (const [i, chunk] of todo.entries()) {
    const values = await withRetry(chunk.id, async () => {
      await throttle.wait(estimateTokens(chunk.embed_text));
      return embedOne(ai, chunk.embed_text);
    });
    await check(
      supabase
        .from("chunks")
        .update({ embedding: JSON.stringify(values), embed_text_hash: sha256(chunk.embed_text), updated_at: new Date().toISOString() })
        .eq("id", chunk.id),
      `saving embedding for ${chunk.id}`,
    );
    console.log(`   [${String(i + 1).padStart(String(todo.length).length)}/${todo.length}] ${chunk.id}`);
  }
  console.log(`   ✅ all ${file.chunks.length} chunks embedded`);
}

function chunkRow(chunk: Chunk) {
  return {
    id: chunk.id,
    source_id: chunk.source_id,
    act_name: chunk.act_name,
    section: chunk.section,
    section_heading: chunk.section_heading,
    chapter: chunk.chapter,
    part: chunk.part,
    part_count: chunk.part_count,
    text: chunk.text,
    embed_text: chunk.embed_text,
    areas: chunk.areas,
    state: chunk.state,
    doc_type: chunk.doc_type,
    source_url: chunk.source_url,
    last_updated: chunk.last_updated,
    updated_at: new Date().toISOString(),
  };
}

// --- helpers ---------------------------------------------------------------

function sha256(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

// Rough rule for English text: about 4 characters per token.
function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

async function check(query: PromiseLike<{ error: { message: string; code?: string } | null }>, what: string) {
  const { error } = await query;
  if (!error) return;
  const missingTable = error.code === "PGRST205" || error.code === "42P01";
  const hint = missingTable ? " → run server/db/migrations/0002_sources_and_chunks.sql in the Supabase SQL Editor" : "";
  throw new Error(`${what}: ${error.message}${hint}`);
}

// Retries rate-limit (429) and server (5xx) errors, waiting longer each time:
// 5s, 10s, 20s, 40s. A daily-quota 429 can't be fixed by waiting, so it stops.
async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      const message = (error as Error).message;
      if (status === 429 && /per ?day/i.test(message)) {
        throw new DailyQuotaError("daily embedding quota used up. Rerun tomorrow; finished chunks are kept and will be skipped.");
      }
      const retryable = status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt >= MAX_ATTEMPTS) throw new Error(`${label}: ${message}`);
      const delay = 5_000 * 2 ** (attempt - 1);
      console.log(`   ⏳ ${label}: HTTP ${status}, retrying in ${delay / 1000}s (attempt ${attempt + 1}/${MAX_ATTEMPTS})`);
      await sleep(delay);
    }
  }
}

// Sliding one-minute window: before each request, wait until the last 60 seconds
// contain room for this request's tokens and one more request.
function createThrottle() {
  const sent: { at: number; tokens: number }[] = [];
  let total = 0;
  return {
    requestsMade: () => total,
    async wait(tokens: number) {
      for (;;) {
        const now = Date.now();
        while (sent.length && now - sent[0]!.at >= 60_000) sent.shift();
        const used = sent.reduce((sum, r) => sum + r.tokens, 0);
        if (sent.length < REQUESTS_PER_MINUTE && used + tokens <= TOKENS_PER_MINUTE) break;
        await sleep(sent[0]!.at + 60_000 - now + 50);
      }
      sent.push({ at: Date.now(), tokens });
      total++;
    },
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
