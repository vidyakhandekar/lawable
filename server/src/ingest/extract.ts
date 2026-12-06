import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";

// Step 1 of ingestion: pull the raw characters out of a PDF.
// A PDF stores positioned text, not paragraphs or sections; finding the
// structure is the next step's job (structure.ts).
export async function extractPdfText(path: string): Promise<{ text: string; pages: number }> {
  const parser = new PDFParse({ data: await readFile(path) });
  try {
    const result = await parser.getText();
    return { text: result.text, pages: result.total };
  } finally {
    await parser.destroy();
  }
}
