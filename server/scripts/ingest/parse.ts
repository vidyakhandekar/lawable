// npm run ingest:parse
// PDF → clean text → one chunk per section → data/processed/<area>/<source>.json
// Free and offline: no API calls. Review the JSON before running ingest:embed.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { ChunkSchema, SourcesFileSchema, type SourceEntry } from "@lawable/shared";

import { chunkSections, MAX_CHARS } from "../../src/ingest/chunk";
import { extractPdfText } from "../../src/ingest/extract";
import { parseActStructure } from "../../src/ingest/structure";

const PARSER_VERSION = 2;
const DATA_DIR = resolve(import.meta.dirname, "../../../data");

const sources = SourcesFileSchema.parse(JSON.parse(await readFile(join(DATA_DIR, "sources.json"), "utf8")));
let failed = false;

for (const source of sources) {
  console.log(`\n📄 ${source.title}`);
  try {
    await parseSource(source);
  } catch (error) {
    failed = true;
    console.error(`   ❌ ${(error as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);

async function parseSource(source: SourceEntry) {
  const pdfPath = join(DATA_DIR, source.file);
  if (!existsSync(pdfPath)) {
    console.log(`   ⏭️  skipped: ${source.file} not downloaded yet`);
    return;
  }

  // The fingerprint proves we are parsing exactly the file recorded in sources.json.
  const bytes = await readFile(pdfPath);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== source.sha256) {
    throw new Error(`${source.file} has changed since it was recorded (sha256 mismatch). Re-verify the source.`);
  }

  const { text, pages } = await extractPdfText(pdfPath);
  const { sections, tocNumbers, footnotes, warnings } = parseActStructure(text);
  if (sections.length === 0) throw new Error(warnings.join("; "));

  const chunks = chunkSections(source, sections).map((chunk) => ChunkSchema.parse(chunk));

  // Cross-check against the act's own table of contents.
  const parsedNumbers = new Set(sections.map((s) => s.number));
  const missing = tocNumbers.filter((n) => !parsedNumbers.has(n));
  const extra = [...parsedNumbers].filter((n) => !tocNumbers.includes(n));
  const sizes = chunks.map((c) => c.text.length).sort((a, b) => a - b);
  const split = sections.filter((s) => chunks.filter((c) => c.section === s.number).length > 1);

  const stats = {
    pages,
    toc_sections: tocNumbers.length,
    parsed_sections: sections.length,
    missing_from_body: missing,
    not_in_toc: extra,
    chunks: chunks.length,
    split_sections: split.map((s) => s.number),
    chars: { min: sizes[0], median: sizes[Math.floor(sizes.length / 2)], max: sizes.at(-1), limit: MAX_CHARS },
    approx_tokens_total: Math.round(sizes.reduce((sum, n) => sum + n, 0) / 4),
  };

  // Files are grouped by their main (first) area; SourceEntrySchema guarantees at least one.
  const outPath = join(DATA_DIR, "processed", source.areas[0]!, `${source.id}.json`);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(
    outPath,
    `${JSON.stringify({ source_id: source.id, sha256, parser_version: PARSER_VERSION, stats, footnotes, warnings, chunks }, null, 2)}\n`,
  );

  const ok = missing.length === 0 && extra.length === 0;
  console.log(`   ${ok ? "✅" : "⚠️ "} ${sections.length} sections parsed (table of contents lists ${tocNumbers.length})`);
  if (missing.length) console.log(`   ⚠️  in table of contents but not found in text: ${missing.join(", ")}`);
  if (extra.length) console.log(`   ⚠️  found in text but not in table of contents: ${extra.join(", ")}`);
  console.log(`   ${chunks.length} chunks; ${split.length} long sections split (${stats.split_sections.join(", ") || "none"})`);
  console.log(`   chunk size: min ${stats.chars.min}, median ${stats.chars.median}, max ${stats.chars.max} chars (limit ${MAX_CHARS})`);
  console.log(`   ≈${stats.approx_tokens_total.toLocaleString()} tokens to embed; ${footnotes.length} footnote(s); ${warnings.length} warning(s)`);
  for (const warning of warnings) console.log(`     · ${warning}`);
  console.log(`   → ${outPath.slice(DATA_DIR.length - 4)}`);
}
