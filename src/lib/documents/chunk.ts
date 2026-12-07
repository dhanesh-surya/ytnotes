import type { PageText } from "@/lib/documents/extract";

export interface DocumentChunk {
  text: string;
  chunkIndex: number;
  pageStart?: number;
  pageEnd?: number;
}

export interface DocChunkOptions {
  maxChars?: number;
  maxSentences?: number;
}

/**
 * Sentence-aware, page-preserving chunker for documents — the sibling of the
 * transcript chunker. Chunks never mix pages unless a page is shorter than a
 * chunk target, and both boundary pages are recorded (PRD §13 equivalent).
 */
export function chunkDocument(pages: PageText[], opts: DocChunkOptions = {}): DocumentChunk[] {
  const maxChars = opts.maxChars ?? 1_600;
  const maxSentences = opts.maxSentences ?? 45;

  type Unit = { text: string; closes: boolean; page?: number };
  const units: Unit[] = [];
  for (const p of pages) {
    for (const para of p.text.split(/\n+/)) {
      const sentences = para.match(/[^.!?]+[.!?]*\s*/g) ?? [];
      for (const s of sentences) {
        const t = s.trim();
        if (t) units.push({ text: t, closes: /[.!?]["')\]]?$/.test(t), page: p.page });
      }
    }
  }

  const chunks: DocumentChunk[] = [];
  let current: Unit[] = [];
  let length = 0;

  const flush = () => {
    if (current.length === 0) return;
    chunks.push({
      text: current.map((u) => u.text).join(" "),
      chunkIndex: chunks.length,
      pageStart: current[0].page,
      pageEnd: current[current.length - 1].page,
    });
    current = [];
    length = 0;
  };

  for (const u of units) {
    const pageChanged = current.length > 0 && current[0].page !== u.page;
    current.push(u);
    length += u.text.length + 1;
    const overBudget = length >= maxChars || current.length >= maxSentences;
    const unbreakableOverflow = length > maxChars * 1.5;
    if ((u.closes && (overBudget || pageChanged)) || unbreakableOverflow) flush();
  }
  flush();
  return chunks;
}
