// npm run check:services
// Confirms each external service is reachable with the keys in server/.env.
// Costs one embedding call; no LLM text generation.

import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import { getServicesConfig, type ServicesConfig } from "../src/config";
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, embeddingText } from "../src/llm/gemini";

type Result = { ok: boolean; detail: string } | { skipped: string };

const checks: Record<string, (config: ServicesConfig) => Promise<Result>> = {
  "Gemini embeddings": checkGeminiEmbeddings,
  "Gemini text models": checkGeminiModels,
  "Supabase + pgvector": checkSupabase,
  "Groq (optional backup)": checkGroq,
};

let config: ServicesConfig;
try {
  config = getServicesConfig();
} catch (error) {
  console.error(`❌ ${(error as Error).message}\n\nCopy server/.env.example to server/.env and fill it in.`);
  process.exit(1);
}

let failed = false;
for (const [name, check] of Object.entries(checks)) {
  const result = await check(config).catch((error: Error) => ({ ok: false, detail: error.message }));
  if ("skipped" in result) {
    console.log(`⏭️  ${name}: skipped (${result.skipped})`);
  } else {
    console.log(`${result.ok ? "✅" : "❌"} ${name}: ${result.detail}`);
    failed ||= !result.ok;
  }
}
process.exit(failed ? 1 : 0);

async function checkGeminiEmbeddings({ GEMINI_API_KEY }: ServicesConfig): Promise<Result> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const response = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: embeddingText.query("employer has not paid salary for two months"),
    config: { outputDimensionality: EMBEDDING_DIMENSIONS },
  });
  const values = response.embeddings?.[0]?.values ?? [];
  // Length (L2 norm) of the vector. Unit-length vectors have norm 1, which is
  // what decision 0011 expects from gemini-embedding-2 at reduced dimensions.
  const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0));
  const ok = values.length === EMBEDDING_DIMENSIONS && Math.abs(norm - 1) < 0.01;
  return { ok, detail: `${EMBEDDING_MODEL} returned ${values.length} dimensions, vector length ${norm.toFixed(4)}` };
}

async function checkGeminiModels({ GEMINI_API_KEY }: ServicesConfig): Promise<Result> {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const flash: string[] = [];
  for await (const model of await ai.models.list()) {
    if (model.name?.includes("flash") && model.supportedActions?.includes("generateContent")) {
      flash.push(model.name.replace("models/", ""));
    }
  }
  return { ok: flash.length > 0, detail: `Flash models available to this key: ${flash.join(", ") || "none"}` };
}

async function checkSupabase({ SUPABASE_URL, SUPABASE_SECRET_KEY }: ServicesConfig): Promise<Result> {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("lawable_health");
  if (error) {
    const hint = error.code === "PGRST202" ? " → run server/db/migrations/0001_enable_pgvector.sql in the SQL Editor" : "";
    return { ok: false, detail: `${error.message}${hint}` };
  }
  const { pgvector, postgres } = data as { pgvector: string | null; postgres: string };
  return { ok: Boolean(pgvector), detail: `Postgres ${postgres}, pgvector ${pgvector ?? "NOT installed"}` };
}

async function checkGroq({ GROQ_API_KEY }: ServicesConfig): Promise<Result> {
  if (!GROQ_API_KEY) return { skipped: "GROQ_API_KEY not set" };
  const response = await fetch("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
  });
  if (!response.ok) return { ok: false, detail: `HTTP ${response.status} ${response.statusText}` };
  const { data } = (await response.json()) as { data: { id: string }[] };
  return { ok: true, detail: `${data.length} models available` };
}
