import { describe, expect, it } from "vitest";
import { chunkDocument } from "@/lib/documents/chunk";

describe("chunkDocument", () => {
  it("keeps page anchors", () => {
    const chunks = chunkDocument([{ page: 3, text: "First sentence. Second sentence." }]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].pageStart).toBe(3);
    expect(chunks[0].pageEnd).toBe(3);
  });

  it("splits across pages and records spans", () => {
    const bigSentence = `${"Binary search halves the search space repeatedly. ".repeat(50)}`;
    const pages = [
      { page: 1, text: bigSentence },
      { page: 2, text: `The complexity is O(log n). ${bigSentence}` },
      { page: 3, text: "Prerequisite: the array must be sorted." },
    ];
    const chunks = chunkDocument(pages, { maxChars: 400 });
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) {
      expect(c.pageStart).toBeDefined();
      expect(c.pageEnd).toBeGreaterThanOrEqual(c.pageStart as number);
    }
    const joined = chunks.map((c) => c.text).join(" ");
    expect(joined).toContain("Prerequisite");
    expect(chunks[0].pageStart).toBe(1);
  });

  it("handles empty & whitespace pages", () => {
    expect(chunkDocument([])).toEqual([]);
    const chunks = chunkDocument([{ page: 1, text: "" }, { page: 2, text: "  \n " }]);
    expect(chunks).toEqual([]);
  });

  it("assigns sequential chunk indices", () => {
    const pages = [{ page: undefined, text: "one. two. three." }];
    const chunks = chunkDocument(pages, { maxSentences: 1 });
    expect(chunks.map((c) => c.chunkIndex)).toEqual([0, 1, 2]);
  });
});
