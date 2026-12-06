import { ApiError, type GoogleGenAI } from "@google/genai";
import { z } from "zod";

// The "embedding contract" (docs/decisions/0011). Ingestion and search must use
// exactly these values. Changing any of them means re-embedding every chunk
// and re-measuring the relevance threshold T.

export const EMBEDDING_MODEL = "gemini-embedding-2";
export const EMBEDDING_DIMENSIONS = 768;

// gemini-embedding-2 has no task_type setting. These prefixes tell it whether a
// text is a document being stored or a query searching for documents.
export const embeddingText = {
  document: (title: string, text: string) => `title: ${title} | text: ${text}`,
  query: (query: string) => `task: search result | query: ${query}`,
};

// Embeds ONE text and checks the result before anyone stores or compares it.
// Careful: with gemini-embedding-2, passing several plain strings in `contents`
// returns a single *merged* embedding, not one per string (Gemini docs, checked
// 2026-11-04). So callers send one text per call.
export async function embedOne(ai: GoogleGenAI, text: string): Promise<number[]> {
  const response = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text,
    config: { outputDimensionality: EMBEDDING_DIMENSIONS },
  });
  const embeddings = response.embeddings ?? [];
  const values = embeddings[0]?.values ?? [];
  if (embeddings.length !== 1 || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`expected 1 embedding of ${EMBEDDING_DIMENSIONS} numbers, got ${embeddings.length} of ${values.length}`);
  }
  // Unit length is what makes cosine similarity behave as decision 0011 assumes.
  const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0));
  if (Math.abs(norm - 1) > 0.01) throw new Error(`embedding is not unit length (length ${norm.toFixed(4)})`);
  return values;
}

// ---------------------------------------------------------------------------
// Text model: writes the answer (decision 0013).
// ---------------------------------------------------------------------------

// Free tier: 500 requests/day, 15/minute. One question costs 1 call, or 2 when
// the citation check asks for a rewrite. The ID lives in one place so switching
// models is a one-line change.
export const TEXT_MODEL = "gemini-3.5-flash-lite";

// Temperature controls randomness. 0 = always the most likely word (stiff,
// repetitive); 1 = much more varied (and more likely to make things up). 0.2
// allows a little natural wording while keeping the model close to the given
// law text (ARCHITECTURE §7).
export const ANSWER_TEMPERATURE = 0.2;

// The model replied, but not with JSON in the shape we asked for. We never put
// the model's raw text in this message: it may repeat the user's own words.
export class ModelOutputError extends Error {
  override name = "ModelOutputError";
}

// Gemini said "too many requests" (429) or "overloaded" (503). The route turns
// this into a friendly "busy, try again shortly" message.
export function isGeminiBusyError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 429 || error.status === 503);
}

// Asks the text model for JSON and checks it with zod.
//
// "Structured output": we send a JSON Schema with the request
// (`responseMimeType: "application/json"` + `responseJsonSchema`; field names
// checked against @google/genai 2.32.0's types and the Gemini API reference,
// 2026-12-03). Gemini then constrains its output to that shape. Two checks
// still happen here, because the docs say some schema rules (e.g. string
// lengths) are silently ignored, and a reply can be cut off part-way:
//   1. JSON.parse: is it valid JSON at all?
//   2. zod: does it have the right fields and types?
//
// `jsonSchema` is what Gemini sees; by default it is generated from `schema`.
// A caller may pass a stricter one (generate.ts lists the allowed chunk IDs).
export async function generateJSON<T extends z.ZodType>(
  ai: GoogleGenAI,
  options: { system: string; prompt: string; schema: T; jsonSchema?: unknown; temperature?: number },
): Promise<z.infer<T>> {
  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: options.prompt,
    config: {
      systemInstruction: options.system,
      temperature: options.temperature ?? ANSWER_TEMPERATURE,
      responseMimeType: "application/json",
      responseJsonSchema: options.jsonSchema ?? toGeminiJsonSchema(options.schema),
    },
  });

  const text = response.text;
  if (!text) throw new ModelOutputError(`empty reply (finish reason: ${response.candidates?.[0]?.finishReason ?? "unknown"})`);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ModelOutputError("reply was not valid JSON");
  }
  const result = options.schema.safeParse(json);
  if (!result.success) {
    // Only the paths of the bad fields, never their contents.
    const paths = result.error.issues.map((issue) => issue.path.join(".") || "(root)");
    throw new ModelOutputError(`reply did not match the schema at: ${paths.join(", ")}`);
  }
  return result.data;
}

// zod → JSON Schema. `io: "input"` leaves out `additionalProperties: false`.
// `$schema` is removed because it isn't in Gemini's list of supported keywords.
export function toGeminiJsonSchema(schema: z.ZodType): unknown {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { target: "draft-2020-12", io: "input" });
  return rest;
}
