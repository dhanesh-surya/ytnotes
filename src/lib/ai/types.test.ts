import { describe, expect, it } from "vitest";
import { selectRelevantChunks, type AiContextItem } from "@/lib/ai/types";

describe("selectRelevantChunks", () => {
  it("returns all chunks unchanged when total characters fit within budget", () => {
    const chunks: AiContextItem[] = [
      { ref: "page 1", text: "Intro to algorithms." },
      { ref: "page 2", text: "Binary search runs in O(log n)." },
    ];
    expect(selectRelevantChunks(chunks, "binary search", 500)).toEqual(chunks);
  });

  it("picks relevant chunks from later in the source and preserves chronological order", () => {
    const chunks: AiContextItem[] = [
      { ref: "page 1", text: "A".repeat(120) + " introduction overview" },
      { ref: "page 2", text: "B".repeat(120) + " unrelated filler" },
      { ref: "page 3", text: "C".repeat(120) + " photosynthesis chlorophyll light" },
      { ref: "page 4", text: "D".repeat(120) + " more unrelated text" },
      { ref: "page 5", text: "E".repeat(120) + " chlorophyll absorbs red and blue light" },
    ];

    const selected = selectRelevantChunks(chunks, "How does chlorophyll work in photosynthesis?", 350);
    const refs = selected.map((c) => c.ref);

    expect(refs).toContain("page 3");
    expect(refs).toContain("page 5");
    // Preserves original order
    expect(refs.indexOf("page 3")).toBeLessThan(refs.indexOf("page 5"));
  });
});
