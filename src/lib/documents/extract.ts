import mammoth from "mammoth";

export type DocumentKind = "pdf" | "docx" | "txt";

export interface PageText {
  page?: number;
  text: string;
}

export interface ExtractedDocument {
  kind: DocumentKind;
  pages: PageText[];
  pageCount?: number;
}

const MIME_BY_EXT: Record<string, string[]> = {
  pdf: ["application/pdf"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
  ],
  txt: ["text/plain", "application/octet-stream"],
};

const EXTENSIONS = Object.keys(MIME_BY_EXT) as DocumentKind[];

export function kindFromFilename(name: string): DocumentKind | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return (EXTENSIONS as string[]).includes(ext) ? (ext as DocumentKind) : null;
}

const MAX_SIZE_BYTES = 15 * 1024 * 1024;
export const UPLOAD_LIMITS = { maxBytes: MAX_SIZE_BYTES, maxPages: 200, maxTxtChars: 2_000_000 };

/** Reject files whose bytes disagree with the claimed type (cheap magic-number sniffing). */
export function validateBuffer(kind: DocumentKind, buf: Buffer): void {
  if (buf.length === 0) throw new Error("File is empty");
  if (buf.length > MAX_SIZE_BYTES) throw new Error("File exceeds the 15 MB limit");
  const head = buf.subarray(0, 1024);
  if (kind === "pdf") {
    if (!head.toString("latin1").trimStart().startsWith("%PDF-"))
      throw new Error("File content is not a valid PDF");
  }
  if (kind === "docx") {
    if (!(buf[0] === 0x50 && buf[1] === 0x4b)) throw new Error("File content is not a valid DOCX");
  }
  if (kind === "txt") {
    const sample = head.toString("utf8");
    if (sample.includes("\u0000")) throw new Error("Binary content is not allowed for .txt uploads");
  }
}

function normalizeText(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractDocument(kind: DocumentKind, buf: Buffer): Promise<ExtractedDocument> {
  if (kind === "txt") {
    const text = normalizeText(buf.toString("utf8"));
    if (text.length > UPLOAD_LIMITS.maxTxtChars) throw new Error("Text file is too large");
    return { kind, pages: [{ page: 1, text }], pageCount: 1 };
  }

  if (kind === "docx") {
    const { value } = await mammoth.extractRawText({ buffer: buf });
    const text = normalizeText(value);
    if (!text) throw new Error("No extractable text found in DOCX");
    return { kind, pages: [{ page: 1, text }], pageCount: 1 };
  }

  // PDF — pdfjs-dist is ESM-only; Node.js requires the legacy build.
  // Preload the worker onto globalThis.pdfjsWorker so serverless environments
  // (like Vercel) don't fail trying to dynamically resolve pdf.worker.mjs.
  const workerGlobal = globalThis as typeof globalThis & { pdfjsWorker?: unknown };
  if (!workerGlobal.pdfjsWorker) {
    workerGlobal.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  }
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(buf) });
  const doc = await task.promise;
  const pageCount = Math.min(doc.numPages, UPLOAD_LIMITS.maxPages);
  const pages: PageText[] = [];
  for (let i = 1; i <= pageCount; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    let lastY: number | null = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform[5];
      const eol = item.hasEOL || (lastY !== null && Math.abs(lastY - y) > 2.5);
      text += eol ? "\n" + item.str : item.str === "" ? "" : (text ? " " : "") + item.str;
      lastY = y;
    }
    const cleaned = normalizeText(text);
    if (cleaned) pages.push({ page: i, text: cleaned });
  }
  await task.destroy();
  if (pages.length === 0) {
    throw new Error(
      "No text layer found — scanned/image-only PDFs need OCR, which ships in a later phase"
    );
  }
  return { kind, pages, pageCount: doc.numPages };
}
