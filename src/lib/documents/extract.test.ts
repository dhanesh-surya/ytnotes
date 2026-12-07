import { describe, expect, it } from "vitest";
import { extractDocument, kindFromFilename, validateBuffer } from "@/lib/documents/extract";

/**
 * Builds a genuinely valid PDF (correct xref offsets) with one text object per
 * page — mirrors the output a real export tool would produce.
 */
export function makePdf(pages: string[][]): Buffer {
  const escape = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const objects: string[] = [];
  const pageObjNums = pages.map((_, i) => 4 + i * 2);

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

  pages.forEach((lines, i) => {
    const pageNum = 4 + i * 2;
    const contentNum = pageNum + 1;
    const content =
      "BT /F1 14 Tf 72 730 Td 20 TL " + lines.map((l) => `(${escape(l)}) Tj T* `).join("") + "ET";
    objects[pageNum] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentNum} 0 R ` +
      `/Resources << /Font << /F1 3 0 R >> >> >>`;
    objects[contentNum] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  const header = "%PDF-1.4\n";
  let body = "";
  const offsets: number[] = [];
  for (let n = 1; n < objects.length; n++) {
    if (!objects[n]) continue;
    offsets[n] = header.length + body.length;
    body += `${n} 0 obj\n${objects[n]}\nendobj\n`;
  }
  const count = offsets.filter(Boolean).length;
  let xref = `xref\n0 ${count + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n < objects.length; n++) {
    if (!offsets[n]) continue;
    xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${count + 1} /Root 1 0 R >>\nstartxref\n${(header.length + body.length + (xref.length)).toString()}\n%%EOF\n`;
  return Buffer.from(header + body + xref + trailer, "latin1");
}

const PDF = makePdf([
  ["Vector Calculus Primer.", "Gradient descent updates parameters against the loss surface."],
  ["The learning rate controls step size and must be tuned per model."],
]);

describe("kindFromFilename", () => {
  it("maps extensions", () => {
    expect(kindFromFilename("Paper.Final.PDF")).toBe("pdf");
    expect(kindFromFilename("notes.txt")).toBe("txt");
    expect(kindFromFilename("lecture.docx")).toBe("docx");
    expect(kindFromFilename("slide.pptx")).toBeNull();
    expect(kindFromFilename("no-extension")).toBeNull();
  });
});

describe("validateBuffer", () => {
  it("accepts real files and rejects spoofs", () => {
    expect(() => validateBuffer("pdf", PDF)).not.toThrow();
    expect(() => validateBuffer("pdf", Buffer.from("MZ\u0090\u0003")));
    expect(() => validateBuffer("pdf", Buffer.from("not a pdf"))).toThrow(/not a valid PDF/);
    expect(() => validateBuffer("docx", Buffer.from("not a zip"))).toThrow(/not a valid DOCX/);
    expect(() => validateBuffer("txt", Buffer.from("Hello, plain text."))).not.toThrow();
    expect(() => validateBuffer("txt", Buffer.from([0x00, 0x01, 0x02]))).toThrow(/Binary/);
    expect(() => validateBuffer("txt", Buffer.alloc(0))).toThrow(/empty/);
  });
});

describe("extractDocument(pdf)", () => {
  it("extracts per-page text", async () => {
    const doc = await extractDocument("pdf", PDF);
    expect(doc.kind).toBe("pdf");
    expect(doc.pageCount).toBe(2);
    expect(doc.pages).toHaveLength(2);
    const all = doc.pages.map((p) => p.text).join(" ");
    expect(all).toMatch(/Vector Calculus Primer/);
    expect(all).toMatch(/learning rate controls step size/);
    expect(doc.pages[0].page).toBe(1);
    expect(doc.pages[1].page).toBe(2);
  }, 30_000);

  it("extracts txt", async () => {
    const doc = await extractDocument("txt", Buffer.from("Hello.\n\nWorld — paragraph two."));
    expect(doc.pages[0].text).toContain("paragraph two");
  });
});
