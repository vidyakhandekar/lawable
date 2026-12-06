// Step 3 of answering: CHECK THE CITATIONS (ARCHITECTURE §6.10). This is our
// guard against "hallucinated law", i.e. the model naming a section that we
// never gave it.
//
// Checks:
//   1. Every chunkId the model cited is one we actually retrieved.
//   2. The prose is scanned for section mentions ("Section 5", "Sec. 5",
//      "s. 5", "u/s 5", "sections 5 and 6"). Each number must be the section
//      of a retrieved chunk. A section number that appears only INSIDE a
//      chunk's text (a cross-reference) still fails: we couldn't link it or
//      show its text, so the user couldn't check it.
//   3. Act names with a year ("… Act, 2000", "… Code, 2000"): the year must be
//      in a retrieved chunk's act name. This is a cheap partial check; act
//      names without a year are not caught.
//   4. A deadline must point to a retrieved chunk (basedOnChunkId), and every
//      number in it must appear in that chunk's text.
//
// index.ts uses these functions like this: draft → findCitationProblems → if
// any, regenerate once with a stricter prompt → if still any,
// stripBadCitations removes the bad parts.

import type { ModelAnswer } from "./generate";
import type { RetrievedChunk } from "./retrieve";

export type CitationProblem =
  | { kind: "unknown_chunk_id"; chunkId: string }
  | { kind: "unknown_section"; section: string }
  | { kind: "unknown_act_year"; year: string }
  | { kind: "unsupported_deadline"; step: number };

// A short description, fed back to the model in the stricter retry prompt.
export function describeProblem(problem: CitationProblem): string {
  switch (problem.kind) {
    case "unknown_chunk_id":
      return `chunkId "${problem.chunkId}" is not one of the provided chunks`;
    case "unknown_section":
      return `you mentioned section ${problem.section}, which is not one of the provided chunks`;
    case "unknown_act_year":
      return `you mentioned a law from the year ${problem.year}, which is not one of the provided chunks`;
    case "unsupported_deadline":
      return `next step ${problem.step + 1} has a deadline that is not stated in the chunk it is based on`;
  }
}

// "Section 5", "sections 5 and 6", "Sec. 12A(1)", "s. 5", "ss. 5, 6", "u/s 5".
// Group 1 is the number list. Sub-section brackets like (1)(a) are allowed
// after each number and ignored when comparing.
const SECTION_MENTION =
  /(?:\bsections?\b|\bsecs?\b\.?|\bss?\.|\bu\/s\b\.?)\s*(\d+[A-Z]{0,2}(?:\s*\([0-9a-z]+\))*(?:\s*(?:,|and|or|to|&)\s*\d+[A-Z]{0,2}(?:\s*\([0-9a-z]+\))*)*)/gi;

// "Act, 2000", "Act 2000", "Code, 2000", "Rules, 2000". Case-sensitive on
// purpose, so the verb "act" in "you may act quickly" doesn't match.
const ACT_YEAR_MENTION = /\b(?:Act|Code|Rules)\b,?\s*(?:of\s+)?(\d{4})\b/g;

// Words people use for numbers in law text ("within thirty days").
const NUMBER_WORDS =
  /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|hundred)\b/gi;

type Context = { chunksById: Map<string, RetrievedChunk>; sections: Set<string>; actNames: string[] };

function contextFor(chunks: RetrievedChunk[]): Context {
  return {
    chunksById: new Map(chunks.map((c) => [c.id, c])),
    sections: new Set(chunks.map((c) => normaliseSection(c.section))),
    actNames: chunks.map((c) => c.actName),
  };
}

// "12a" and "12A" are the same section.
function normaliseSection(section: string): string {
  return section.trim().toUpperCase();
}

// Finds bad section / act-year mentions in one piece of prose.
function proseProblems(text: string, ctx: Context): CitationProblem[] {
  const problems: CitationProblem[] = [];
  for (const match of text.matchAll(SECTION_MENTION)) {
    const numbers = (match[1] ?? "").replace(/\([^)]*\)/g, "").match(/\d+[A-Z]{0,2}/gi) ?? [];
    for (const n of numbers) {
      if (!ctx.sections.has(normaliseSection(n))) problems.push({ kind: "unknown_section", section: n });
    }
  }
  for (const match of text.matchAll(ACT_YEAR_MENTION)) {
    const year = match[1] ?? "";
    if (!ctx.actNames.some((name) => name.includes(year))) problems.push({ kind: "unknown_act_year", year });
  }
  return problems;
}

function deadlineSupported(deadline: string | undefined, basedOnChunkId: string | undefined, ctx: Context): boolean {
  if (deadline === undefined) return true;
  const chunk = basedOnChunkId === undefined ? undefined : ctx.chunksById.get(basedOnChunkId);
  if (!chunk) return false;
  const tokens = [...(deadline.match(/\d+/g) ?? []), ...(deadline.match(NUMBER_WORDS) ?? [])];
  return tokens.every((token) => new RegExp(`\\b${token}\\b`, "i").test(chunk.text));
}

// Every piece of model-written prose in the answer.
function allProse(answer: ModelAnswer): string[] {
  return [
    answer.situation,
    ...answer.laws.map((law) => law.plainSummary),
    ...answer.nextSteps.flatMap((step) => [
      step.title,
      step.detail,
      step.whoToApproach ?? "",
      step.deadline ?? "",
      ...(step.documents ?? []),
    ]),
    answer.lawyer.whenToGetOne,
  ];
}

export function findCitationProblems(answer: ModelAnswer, chunks: RetrievedChunk[]): CitationProblem[] {
  const ctx = contextFor(chunks);
  const problems: CitationProblem[] = [];
  for (const law of answer.laws) {
    if (!ctx.chunksById.has(law.chunkId)) problems.push({ kind: "unknown_chunk_id", chunkId: law.chunkId });
  }
  for (const [i, step] of answer.nextSteps.entries()) {
    if (step.basedOnChunkId !== undefined && !ctx.chunksById.has(step.basedOnChunkId)) {
      problems.push({ kind: "unknown_chunk_id", chunkId: step.basedOnChunkId });
    }
    if (!deadlineSupported(step.deadline, step.basedOnChunkId, ctx)) problems.push({ kind: "unsupported_deadline", step: i });
  }
  for (const text of allProse(answer)) problems.push(...proseProblems(text, ctx));
  return problems;
}

// Used when the retry still failed. Removes, rather than fixes, anything we
// can't back up:
//   - law entries with an unknown chunkId (and duplicates of the same chunk);
//   - sentences that mention an unknown section or act year;
//   - deadlines we can't find in the chunk, and unknown basedOnChunkIds;
//   - next steps left with no title or detail.
// The result has no problems left, though it may have no laws: the caller then
// returns out-of-scope instead.
export function stripBadCitations(answer: ModelAnswer, chunks: RetrievedChunk[]): ModelAnswer {
  const ctx = contextFor(chunks);
  const clean = (text: string) => removeBadSentences(text, ctx);
  const seen = new Set<string>();

  const laws = answer.laws
    .filter((law) => ctx.chunksById.has(law.chunkId) && !seen.has(law.chunkId) && seen.add(law.chunkId))
    .map((law) => ({ ...law, plainSummary: clean(law.plainSummary) }))
    .filter((law) => law.plainSummary !== "");

  const nextSteps = answer.nextSteps.flatMap((step) => {
    const basedOnChunkId = step.basedOnChunkId !== undefined && ctx.chunksById.has(step.basedOnChunkId) ? step.basedOnChunkId : undefined;
    const deadline =
      step.deadline !== undefined && deadlineSupported(step.deadline, basedOnChunkId, ctx) ? clean(step.deadline) || undefined : undefined;
    const title = clean(step.title);
    const detail = clean(step.detail);
    if (!title || !detail) return [];
    return [
      {
        title,
        detail,
        whoToApproach: step.whoToApproach === undefined ? undefined : clean(step.whoToApproach) || undefined,
        documents: step.documents?.map(clean).filter((d) => d !== ""),
        deadline,
        basedOnChunkId,
      },
    ];
  });

  return {
    // Generic fallbacks, used only if every sentence was removed. They name no law.
    situation: clean(answer.situation) || "Here is what the law we found says about the problem you described.",
    laws,
    nextSteps,
    lawyer: {
      whenToGetOne:
        clean(answer.lawyer.whenToGetOne) || "If you are unsure what to do, or the matter is serious, you may want to speak to a lawyer.",
    },
  };
}

// Splits on sentence ends followed by a capital letter, so "s. 5" or "Sec. 5"
// (a dot followed by a digit) is not treated as the end of a sentence.
function removeBadSentences(text: string, ctx: Context): string {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z"'(])/)
    .filter((sentence) => proseProblems(sentence, ctx).length === 0)
    .join(" ")
    .trim();
}
