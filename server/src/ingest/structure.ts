// Step 2 of ingestion: turn the raw text of an Indian act into its legal
// structure, one record per section, so every chunk can be cited as
// "<Act>, Section N".
//
// Patterns learned from India Code's text PDFs (e.g. the Code on Wages, 2019):
//   - A section starts with "N. Heading.—" (the heading may wrap onto the next line).
//   - Page breaks appear as "-- 3 of 32 --" followed by the printed page number.
//   - Footnotes (commencement dates, amendments) sit at the bottom of a page.
//   - A table of contents ("Arrangement of Sections") repeats every heading first.
//   - Material after the act, such as the Statement of Objects and Reasons, is not law.

export interface ParsedSection {
  number: string; // as printed: "17", "12A"
  heading: string;
  chapter: string | null;
  body: string; // paragraphs separated by "\n"
}

export interface Footnote {
  marker: string;
  text: string;
}

export interface StructureResult {
  sections: ParsedSection[];
  tocNumbers: string[]; // section numbers listed in the table of contents
  footnotes: Footnote[];
  warnings: string[];
}

const PAGE_MARKER = /^-- \d+ of \d+ --$/;
const PAGE_NUMBER = /^\d{1,4}$/;
// Some India Code PDFs (e.g. the POSH Act) print a diagonal "IndiaCode" watermark
// on every page; the text layer turns it into a line of its own.
const WATERMARK = /^IndiaCode$/;
const TOC_TITLE = /^ARRANGEMENT OF SECTIONS$/;
const CHAPTER = /^CHAPTER [IVXLC]+[A-Z]?$/;
// "17. Time limit…", "12A. …", and the real-world typo "39 .Time limit…"
const SECTION_START = /^(\d+)([A-Z]{0,2})\s*\.\s*(\S.*)$/;
const FOOTNOTE_START = /^(\d{1,2})\.\s?(\d{1,2}(st|nd|rd|th)\b|Subs\.|Ins\.|Omitted|The words|Vide|See )/;
// A new paragraph starts at "(1)", "(a)", "(iv)", "Provided", "Explanation"…
const PARAGRAPH_START = /^(\((\d+[A-Z]?|[a-z]{1,4})\)|Provided\b|Explanation\b|Illustration)/;
const UPPERCASE_TITLE = /^[A-Z0-9 ,.'’()&\-–—]+$/;
const HEADING_END = ".—";
const END_MARKERS = [/^STATEMENT OF OBJECTS AND REASONS$/, /^NOTES ON CLAUSES$/];
// A section may be skipped in the printed text (e.g. omitted by amendment).
// We accept a jump of up to this many numbers, with a warning.
const MAX_SECTION_JUMP = 3;

export function parseActStructure(rawText: string): StructureResult {
  const warnings: string[] = [];
  const { lines, footnotes } = removePageFurniture(rawText);

  const bodyStart = findBodyStart(lines);
  if (bodyStart === -1) {
    return { sections: [], tocNumbers: [], footnotes, warnings: ["Could not find section 1 (\"1. … .—\")"] };
  }
  // Only read the table of contents itself: the pages before it can hold other
  // numbered lists (e.g. "1. The Repealing and Amending Act, 2016").
  const tocStart = lines.slice(0, bodyStart).findIndex((line) => TOC_TITLE.test(line));
  const tocNumbers = lines
    .slice(tocStart === -1 ? 0 : tocStart, bodyStart)
    .map((line) => SECTION_START.exec(line))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => m[1]! + m[2]!);

  const endIndex = lines.findIndex((line, i) => i > bodyStart && END_MARKERS.some((re) => re.test(line)));
  const bodyEnd = endIndex === -1 ? lines.length : endIndex;

  // Start a few lines early so the chapter heading above section 1 is read.
  let i = bodyStart;
  while (i > 0 && bodyStart - i < 4 && !CHAPTER.test(lines[i]!)) i--;
  if (!CHAPTER.test(lines[i]!)) i = bodyStart;

  const sections: (ParsedSection & { lines: string[] })[] = [];
  let chapter: string | null = null;

  for (; i < bodyEnd; i++) {
    const line = lines[i]!;

    if (CHAPTER.test(line)) {
      const titleLines: string[] = [];
      while (i + 1 < bodyEnd && UPPERCASE_TITLE.test(lines[i + 1]!) && !SECTION_START.test(lines[i + 1]!)) {
        titleLines.push(lines[++i]!);
      }
      chapter = titleLines.length ? `${line} — ${titleLines.join(" ")}` : line;
      continue;
    }

    const start = SECTION_START.exec(line);
    const current = sections.at(-1);
    if (start) {
      const number = start[1]! + start[2]!;
      const jump = sectionJump(current?.number, number);
      const heading = readHeading(lines, i, start[3]!);
      if (jump !== null && heading) {
        if (jump > 1) warnings.push(`Section numbers jump from ${current?.number} to ${number}; check for omitted sections.`);
        sections.push({ number, heading: heading.heading, chapter, body: "", lines: heading.firstLine ? [heading.firstLine] : [] });
        i = heading.lastLineIndex;
        continue;
      }
    }

    if (current) current.lines.push(line);
    else warnings.push(`Text before section 1 ignored: "${line.slice(0, 60)}"`);
  }

  const result = sections.map(({ lines: sectionLines, ...section }) => ({
    ...section,
    body: joinParagraphs(sectionLines),
  }));

  removeFootnoteMarkers(result, footnotes, warnings);
  return { sections: result, tocNumbers, footnotes, warnings };
}

// Drops page markers and printed page numbers, and moves footnotes out of the text.
function removePageFurniture(rawText: string): { lines: string[]; footnotes: Footnote[] } {
  const lines: string[] = [];
  const footnotes: Footnote[] = [];
  let atPageTop = true; // page 1 starts with its page number too
  let inFootnote = false;

  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.replace(/\t/g, " ").replace(/\s+/g, " ").trim();
    if (PAGE_MARKER.test(line)) {
      atPageTop = true;
      inFootnote = false;
      continue;
    }
    if (line === "" || WATERMARK.test(line)) continue;
    if (atPageTop) {
      atPageTop = false;
      if (PAGE_NUMBER.test(line)) continue;
    }
    const footnote = FOOTNOTE_START.exec(line);
    if (footnote) {
      inFootnote = true;
      footnotes.push({ marker: footnote[1]!, text: line });
      continue;
    }
    if (inFootnote) {
      footnotes.at(-1)!.text += ` ${line}`;
      continue;
    }
    lines.push(line);
  }
  return { lines, footnotes };
}

// The body starts at section 1 with its ".—"; the table of contents lists
// "1. Short title…." without the dash, so it is skipped.
function findBodyStart(lines: string[]): number {
  return lines.findIndex((line, i) => {
    const m = SECTION_START.exec(line);
    return m !== null && m[1] === "1" && m[2] === "" && readHeading(lines, i, m[3]!) !== null;
  });
}

// Reads "Heading.—first words", allowing the heading to wrap over up to 3 lines.
function readHeading(lines: string[], index: number, rest: string) {
  let text = rest;
  for (let j = index; j < Math.min(index + 3, lines.length); j++) {
    if (j > index) text += ` ${lines[j]}`;
    const end = text.indexOf(HEADING_END);
    if (end !== -1) {
      return {
        heading: text.slice(0, end).trim(),
        firstLine: text.slice(end + HEADING_END.length).trim(),
        lastLineIndex: j,
      };
    }
  }
  return null;
}

// How far `next` is from `previous` in section order, or null if it can't be the next section.
// Sections must appear in order, which stops stray numbers (footnotes, wrapped
// cross-references like "…section\n47 shall apply") from being read as section starts.
function sectionJump(previous: string | undefined, next: string): number | null {
  const parse = (s: string) => ({ n: Number.parseInt(s, 10), suffix: s.replace(/^\d+/, "") });
  const b = parse(next);
  if (previous === undefined) return b.n === 1 && b.suffix === "" ? 1 : null;
  const a = parse(previous);
  if (b.n === a.n && b.suffix > a.suffix) return 1; // 12 → 12A → 12B
  if (b.suffix === "" && b.n > a.n && b.n - a.n <= MAX_SECTION_JUMP) return b.n - a.n;
  return null;
}

// PDF lines are visual lines. Join them back into paragraphs, keeping a line
// break before each "(1)", "(a)", "Provided…" so the structure stays readable.
// A marker only starts a new paragraph if the previous line ended a clause;
// otherwise it is a wrapped cross-reference: "…under sub-section⏎(3) of section 21".
function joinParagraphs(lines: string[]): string {
  const paragraphs: string[] = [];
  for (const line of lines) {
    const last = paragraphs.at(-1);
    if (last === undefined || (PARAGRAPH_START.test(line) && CLAUSE_END.test(last))) paragraphs.push(line);
    else paragraphs[paragraphs.length - 1] = last.endsWith("-") ? last + line : `${last} ${line}`;
  }
  return paragraphs.join("\n");
}

// How a clause or list item ends in Indian drafting: ".", ";", ":", ",", "—", "; or", "; and".
const CLAUSE_END = /([.;:,—–]|[;,]\s+(or|and))$/;

// Footnote reference numbers are glued to the text in two ways:
//   - after a word: "such date1 as" (commencement notes);
//   - before an amendment bracket: "the 2[Local Committee]", meaning "these words
//     were substituted; see footnote 2". We keep the brackets (India Code's sign
//     that the words were amended) and drop only the number.
// Every removal is logged so a human can check it.
function removeFootnoteMarkers(sections: ParsedSection[], footnotes: Footnote[], warnings: string[]) {
  for (const marker of new Set(footnotes.map((f) => f.marker))) {
    const afterWord = new RegExp(`([a-z])${marker}(?=[\\s,.;:])`, "g");
    const beforeBracket = new RegExp(`(^|[\\s“"‘(])${marker}\\[`, "gm");
    for (const section of sections) {
      for (const field of ["heading", "body"] as const) {
        section[field] = section[field]
          .replace(afterWord, (match, letter: string) => {
            warnings.push(`Removed footnote marker in section ${section.number}: "${match}" → "${letter}"`);
            return letter;
          })
          .replace(beforeBracket, (match, before: string) => {
            warnings.push(`Removed amendment marker in section ${section.number}: "${match.trim()}" → "${before.trim()}["`);
            return `${before}[`;
          });
      }
    }
  }
}
