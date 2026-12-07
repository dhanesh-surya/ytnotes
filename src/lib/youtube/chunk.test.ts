import { describe, expect, it } from "vitest";
import { chunkTranscript, chunkPlainText, textToCues, formatTimestamp } from "@/lib/youtube/chunk";
import type { RawCue } from "@/lib/youtube/transcript";

function cue(text: string, start: number, dur = 4): RawCue {
  return { text, start, end: start + dur };
}

describe("chunkTranscript", () => {
  it("returns no chunks for empty input", () => {
    expect(chunkTranscript([])).toEqual([]);
  });

  it("groups short sentences into one chunk", () => {
    const cues = [cue("Hello there.", 0), cue("This is a lecture.", 4), cue("Enjoy it.", 8)];
    const chunks = chunkTranscript(cues);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].startTime).toBe(0);
    expect(chunks[0].endTime).toBe(12);
    expect(chunks[0].text).toBe("Hello there. This is a lecture. Enjoy it.");
  });

  it("respects char budget and preserves order + timeline", () => {
    const sentence = "The quick brown fox jumps over the lazy dog again and again.";
    const cues = Array.from({ length: 200 }, (_, i) => cue(`${sentence} Number ${i}.`, i * 6));
    const chunks = chunkTranscript(cues, { maxChars: 600 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].chunkIndex).toBe(0);
    expect(chunks[chunks.length - 1].chunkIndex).toBe(chunks.length - 1);
    for (let i = 1; i < chunks.length; i++) {
      expect(chunks[i].startTime).toBeGreaterThanOrEqual(chunks[i - 1].endTime - 6);
      expect(chunks[i].startTime >= chunks[i - 1].startTime).toBe(true);
    }
    const allText = chunks.map((c) => c.text).join(" ");
    expect(allText).toContain("Number 199.");
  });

  it("flushes trailing unterminated text", () => {
    const chunks = chunkTranscript([cue("No punctuation at end", 0)]);
    expect(chunks).toHaveLength(1);
  });
  it("splits a single oversized cue (synced-lyrics case) into timed pieces", () => {
    const long = "lyric line here ".repeat(400); // ~6400 chars, no sentence terminators
    const chunks = chunkTranscript([cue(long, 0, 200)], { maxChars: 800 });
    expect(chunks.length).toBeGreaterThan(2);
    // Timeline still covers the full span and stays monotonic.
    expect(chunks[0].startTime).toBe(0);
    expect(chunks[chunks.length - 1].endTime).toBeLessThanOrEqual(200);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(800 * 2);
  });
});

describe("textToCues", () => {
  it("returns no cues for empty or whitespace input", () => {
    expect(textToCues("")).toEqual([]);
    expect(textToCues("   \n\t ")).toEqual([]);
  });

  it("splits sentences into zero-timestamped cues", () => {
    const cues = textToCues("First sentence. Second one! Third?");
    expect(cues).toHaveLength(3);
    expect(cues[0].text).toBe("First sentence.");
    for (const c of cues) {
      expect(c.start).toBe(0);
      expect(c.end).toBe(0);
    }
  });

  it("collapses runs of whitespace and keeps unterminated trailing text", () => {
    const cues = textToCues("  Lots   of\nspaces here.   trailing without punctuation  ");
    expect(cues.map((c) => c.text)).toEqual([
      "Lots of spaces here.",
      "trailing without punctuation",
    ]);
  });
});

describe("chunkPlainText", () => {
  it("chunks a pasted transcript into ordered, non-empty pieces", () => {
    const sentence = "This is a reasonably long sentence that carries some real content about the topic.";
    const text = Array.from({ length: 60 }, (_, i) => `${sentence} Marker ${i}.`).join(" ");
    const chunks = chunkPlainText(text, { maxChars: 600 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].chunkIndex).toBe(0);
    expect(chunks[chunks.length - 1].chunkIndex).toBe(chunks.length - 1);
    for (const c of chunks) {
      expect(c.text.length).toBeGreaterThan(0);
      expect(c.startTime).toBe(0);
      expect(c.endTime).toBe(0);
    }
    expect(chunks.map((c) => c.text).join(" ")).toContain("Marker 59.");
  });

  it("returns no chunks for empty input", () => {
    expect(chunkPlainText("")).toEqual([]);
  });
});

describe("formatTimestamp", () => {
  it("formats seconds, with hours when needed", () => {
    expect(formatTimestamp(0)).toBe("0:00");
    expect(formatTimestamp(75)).toBe("1:15");
    expect(formatTimestamp(512)).toBe("8:32");
    expect(formatTimestamp(3723)).toBe("1:02:03");
    expect(formatTimestamp(-5)).toBe("0:00");
  });
});
