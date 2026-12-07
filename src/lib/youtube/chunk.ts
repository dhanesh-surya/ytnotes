import type { RawCue } from "@/lib/youtube/transcript";

export interface TranscriptChunk {
  text: string;
  startTime: number;
  endTime: number;
  chunkIndex: number;
}

export interface ChunkOptions {
  /** Target maximum characters per chunk. */
  maxChars?: number;
  /** Hard cap on sentences merged into one chunk (keeps chunks granular). */
  maxSentences?: number;
}

function splitByWords(text: string, size: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let buf = "";
  for (const w of words) {
    if (buf && buf.length + w.length + 1 > size) {
      out.push(buf);
      buf = w;
    } else {
      buf = buf ? `${buf} ${w}` : w;
    }
  }
  if (buf) out.push(buf);
  return out.length ? out : [text];
}

/**
 * Split a single oversized caption cue (e.g. synced-lyrics tracks that pack
 * the whole page into one cue) into pieces with proportional timestamps.
 * Prefers punctuation boundaries; falls back to word-boundary segmentation.
 */
function explodeCue(cue: RawCue, maxChars: number): RawCue[] {
  if (cue.text.length <= maxChars) return [cue];
  const sentences = cue.text.match(/[^.!?]+[.!?]*/g) ?? [];
  const parts =
    sentences.length > 1
      ? sentences
      : splitByWords(cue.text, Math.max(200, Math.floor(maxChars / 2)));
  const total = parts.reduce((a, p) => a + p.length, 0) || 1;
  const span = Math.max(0, cue.end - cue.start);
  let pos = 0;
  return parts.map((p) => {
    const start = cue.start + Math.floor((pos / total) * span);
    pos += p.length;
    const end = cue.start + Math.floor((pos / total) * span);
    return { text: p.trim(), start, end: Math.max(end, start + 1) };
  });
}

/**
 * Merge caption cues into semantic chunks (~paragraph sized) while preserving
 * timeline alignment (PRD §13). Sentences are grouped greedily until maxChars.
 */
export function chunkTranscript(cues: RawCue[], opts: ChunkOptions = {}): TranscriptChunk[] {
  const maxChars = opts.maxChars ?? 1_600;
  const maxSentences = opts.maxSentences ?? 40;

  const units = cues
    .flatMap((c) => explodeCue(c, maxChars))
    .filter((c) => c.text.length > 0);

  const chunks: TranscriptChunk[] = [];
  let sentences: RawCue[] = [];
  let length = 0;

  const flush = () => {
    if (sentences.length === 0) return;
    const text = sentences.map((s) => s.text).join(" ");
    chunks.push({
      text,
      startTime: sentences[0].start,
      endTime: sentences[sentences.length - 1].end,
      chunkIndex: chunks.length,
    });
    sentences = [];
    length = 0;
  };

  for (const cue of units) {
    const closesSentence = /[.!?]["')\]]?$/.test(cue.text);
    sentences.push(cue);
    length += cue.text.length + 1;
    if ((closesSentence && (length >= maxChars || sentences.length >= maxSentences)) || length > maxChars * 1.5) {
      flush();
    }
  }
  flush();
  return chunks;
}

/**
 * Turn a pasted, timestamp-free transcript into caption-like cues (one per
 * sentence) so it can flow through the same chunking as captioned videos.
 * Timestamps are unknown, so they are all 0 — the UI hides time anchors for
 * manual transcripts.
 */
export function textToCues(text: string): RawCue[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const sentences = normalized.match(/[^.!?]+[.!?]*/g) ?? [normalized];
  return sentences.map((s) => ({ text: s.trim(), start: 0, end: 0 })).filter((c) => c.text.length > 0);
}

export function chunkPlainText(text: string, opts: ChunkOptions = {}): TranscriptChunk[] {
  return chunkTranscript(textToCues(text), opts);
}

export function formatTimestamp(totalSeconds: number): string {  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
