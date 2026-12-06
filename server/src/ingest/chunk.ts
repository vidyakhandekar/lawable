import type { Chunk, SourceEntry } from "@lawable/shared";

import { embeddingText } from "../llm/gemini";
import type { ParsedSection } from "./structure";

// Step 3 of ingestion: one chunk per section, so each search result is
// citable. Long sections are split, at subsection boundaries where possible.
//
// MAX_CHARS ≈ 800 tokens (English legal text averages ~4 characters per token).
// An embedding squeezes a whole chunk into one vector, so a very long chunk
// blurs several ideas together. Most sections are far shorter than this.
export const MAX_CHARS = 3000;

const SUBSECTION = /^\((\d+)\)/;
const CLAUSE = /^\(([a-z]|z[a-z])\)/;

export function chunkSections(source: SourceEntry, sections: ParsedSection[]): Chunk[] {
  return sections.flatMap((section) => {
    const parts = splitBody(section.body);
    return parts.map((text, index): Chunk => {
      const part = index + 1;
      const partLabel = parts.length > 1 ? ` (part ${part} of ${parts.length})` : "";
      // Contextual header: the act, chapter and heading travel with the text into the
      // embedding, so "the employer shall…" still carries which law it belongs to.
      const title = [source.title, section.chapter, `Section ${section.number}: ${section.heading}${partLabel}`]
        .filter(Boolean)
        .join(" — ");
      return {
        id: `${source.id}-s${section.number}${parts.length > 1 ? `-p${part}` : ""}`,
        source_id: source.id,
        act_name: source.title,
        section: section.number,
        section_heading: section.heading,
        chapter: section.chapter,
        part,
        part_count: parts.length,
        text,
        embed_text: embeddingText.document(title, text),
        areas: source.areas,
        state: source.state,
        doc_type: source.doc_type,
        source_url: source.url,
        last_updated: source.text_as_on ?? null,
      };
    });
  });
}

// Split a section's text into pieces of at most MAX_CHARS, keeping legal units whole:
//   1. by subsection "(1)", "(2)"…
//   2. a subsection still too long (or a section with none, like a definitions
//      list) by lettered clause "(a)", "(b)"… "(z)", "(za)"…, each clause kept with
//      its own sub-items "(i), (ii)" and provisos ("Provided that…");
//   3. then by paragraph, and as a last resort by sentence.
function splitBody(body: string): string[] {
  if (body.length <= MAX_CHARS) return [body];
  const join = (group: string[]) => group.join("\n");

  const units = groupInSequence(body.split("\n"), subsectionIndex).flatMap((subsection) => {
    if (join(subsection).length <= MAX_CHARS) return [join(subsection)];
    return groupInSequence(subsection, clauseIndex).flatMap((clause) => {
      if (join(clause).length <= MAX_CHARS) return [join(clause)];
      return clause.flatMap((p) => (p.length <= MAX_CHARS ? [p] : splitSentences(p)));
    });
  });
  return pack(units);
}

// Start a new group at each marker that is the *next* one in sequence. This tells
// a lettered clause "(i)" (after "(h)") from a roman sub-item "(i)" (after "(d)").
function groupInSequence(paragraphs: string[], indexOf: (p: string) => number | null): string[][] {
  const groups: string[][] = [];
  let expected = 0;
  for (const paragraph of paragraphs) {
    const index = indexOf(paragraph);
    if (groups.length === 0 || index === expected) {
      groups.push([paragraph]);
      if (index === expected) expected++;
    } else {
      groups.at(-1)!.push(paragraph);
    }
  }
  return groups;
}

// "(1)" → 0, "(2)" → 1, …
function subsectionIndex(paragraph: string): number | null {
  const m = SUBSECTION.exec(paragraph);
  return m ? Number(m[1]) - 1 : null;
}

// "(a)" → 0 … "(z)" → 25, "(za)" → 26, "(zb)" → 27 …
function clauseIndex(paragraph: string): number | null {
  const label = CLAUSE.exec(paragraph)?.[1];
  if (!label) return null;
  const letter = (c: string) => c.charCodeAt(0) - 97;
  return label.length === 1 ? letter(label) : 26 + letter(label[1]!);
}

// Greedily put consecutive units together while they fit.
function pack(units: string[], separator = "\n"): string[] {
  const parts: string[] = [];
  for (const unit of units) {
    const last = parts.at(-1);
    if (last !== undefined && last.length + separator.length + unit.length <= MAX_CHARS) {
      parts[parts.length - 1] = last + separator + unit;
    } else {
      parts.push(unit);
    }
  }
  return parts;
}

function splitSentences(paragraph: string): string[] {
  const sentences = paragraph.split(/(?<=[.;:])\s+(?=[A-Z(])/);
  return pack(sentences, " ");
}
