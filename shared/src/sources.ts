import { z } from "zod";

import { AreaSchema, StateSchema } from "./domain";

export const DocTypeSchema = z.enum(["act", "rules", "procedure_guide"]);
export type DocType = z.infer<typeof DocTypeSchema>;

const IsoDate = z.iso.date();

// One entry in data/sources.json: an official document we have collected by hand.
export const SourceEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "lowercase letters, digits and dashes only"),
  title: z.string().min(1),
  act_number: z.string().optional(),
  doc_type: DocTypeSchema,
  areas: z.array(AreaSchema).min(1), // decision 0014: one law can serve several areas
  state: StateSchema,
  file: z.string().min(1), // path relative to data/
  url: z.url(),
  catalogue_url: z.url().optional(),
  publisher: z.string().optional(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  date_downloaded: IsoDate,
  text_as_on: IsoDate.optional(),
  in_force_note: z.string().optional(),
  last_verified: IsoDate.nullable(),
});
export type SourceEntry = z.infer<typeof SourceEntrySchema>;

export const SourcesFileSchema = z.array(SourceEntrySchema);

// One searchable piece of law: a whole section, or one part of a long section.
export const ChunkSchema = z.object({
  id: z.string(), // e.g. "code-on-wages-2019-s17" or "code-on-wages-2019-s2-p3"
  source_id: z.string(),
  act_name: z.string(),
  section: z.string(), // as printed, e.g. "17" or "12A"
  section_heading: z.string(),
  chapter: z.string().nullable(),
  part: z.number().int().positive(),
  part_count: z.number().int().positive(),
  text: z.string().min(1), // the law's own words, cleaned of page furniture
  embed_text: z.string().min(1), // what the embedding model sees (decision 0011 prefix + header)
  areas: z.array(AreaSchema).min(1),
  state: StateSchema,
  doc_type: DocTypeSchema,
  source_url: z.url(),
  last_updated: IsoDate.nullable(),
});
export type Chunk = z.infer<typeof ChunkSchema>;
