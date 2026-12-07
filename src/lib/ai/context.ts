import type { ITranscriptChunk } from "@/lib/db/models/transcript-chunk";
import type { IDocumentChunk } from "@/lib/db/models/document-chunk";
import type { AiContextItem } from "@/lib/ai/types";
import { formatTimestamp } from "@/lib/youtube/chunk";

export function transcriptRefs(c: Pick<ITranscriptChunk, "startTime" | "endTime">): string {
  return c.endTime > c.startTime
    ? `video ${formatTimestamp(c.startTime)} – ${formatTimestamp(c.endTime)}`
    : `video ${formatTimestamp(c.startTime)}`;
}

export function documentRefs(c: Pick<IDocumentChunk, "pageStart" | "pageEnd">): string {
  if (c.pageStart == null) return "document";
  return c.pageEnd && c.pageEnd !== c.pageStart
    ? `page ${c.pageStart} – ${c.pageEnd}`
    : `page ${c.pageStart}`;
}

export function toTranscriptItems(chunks: ITranscriptChunk[]): AiContextItem[] {
  return chunks.map((c) => ({ text: c.text, ref: transcriptRefs(c) }));
}

export function toDocumentItems(chunks: IDocumentChunk[]): AiContextItem[] {
  return chunks.map((c) => ({ text: c.text, ref: documentRefs(c) }));
}
