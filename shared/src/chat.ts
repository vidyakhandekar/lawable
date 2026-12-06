import { z } from "zod";

import { AreaSchema } from "./domain";

// POST /chat/answer — demo slice (decision 0015).
// The app sends the user's question and chosen area; the server retrieves law
// chunks, asks the text model for a four-part answer that cites chunk IDs, and
// fills in act names, section numbers and links from OUR database.
// This file is the contract between the app and the server: both import it.

export const AskRequestSchema = z.object({
  question: z.string().trim().min(10, "Please describe your problem in a little more detail").max(2000),
  area: AreaSchema,
});
export type AskRequest = z.infer<typeof AskRequestSchema>;

// One law the answer relies on. Everything except `plainSummary` comes from the
// chunks table, never from the model, so a citation can't be invented.
export const CitedLawSchema = z.object({
  chunkId: z.string(),
  actName: z.string(),
  section: z.string(), // as printed, e.g. "17" or "12A"
  sectionHeading: z.string(),
  sourceUrl: z.url(), // official source (India Code)
  plainSummary: z.string(), // model-written, simple words, based on that chunk only
});
export type CitedLaw = z.infer<typeof CitedLawSchema>;

export const NextStepSchema = z.object({
  title: z.string(),
  detail: z.string(),
  whoToApproach: z.string().optional(),
  documents: z.array(z.string()).optional(),
  deadline: z.string().optional(), // only if a retrieved chunk states it
  basedOnChunkId: z.string().optional(),
});
export type NextStep = z.infer<typeof NextStepSchema>;

export const AnswerSchema = z.object({
  kind: z.literal("answer"),
  situation: z.string(),
  laws: z.array(CitedLawSchema).min(1),
  nextSteps: z.array(NextStepSchema),
  lawyer: z.object({ whenToGetOne: z.string() }),
  // "Based on law as of …": the oldest last_updated among the cited chunks (ARCHITECTURE §6.9).
  lawAsOn: z.iso.date().nullable(),
});
export type Answer = z.infer<typeof AnswerSchema>;

// Nothing relevant passed the relevance gate. No law is named here on purpose.
export const OutOfScopeSchema = z.object({
  kind: z.literal("out_of_scope"),
  message: z.string(),
});
export type OutOfScope = z.infer<typeof OutOfScopeSchema>;

export const AskResponseSchema = z.discriminatedUnion("kind", [AnswerSchema, OutOfScopeSchema]);
export type AskResponse = z.infer<typeof AskResponseSchema>;

// Any non-2xx response from the server has this body.
export const ApiErrorSchema = z.object({ error: z.string() });
export type ApiError = z.infer<typeof ApiErrorSchema>;
