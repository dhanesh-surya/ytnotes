import mongoose from "mongoose";
import { connectMongo } from "@/lib/db";
import { Source, type TranscriptSourceKey } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { UploadStash } from "@/lib/db/models/upload-stash";
import { fetchVideoMetadata } from "@/lib/youtube/metadata";
import { fetchVideoTranscriptForImport } from "@/lib/youtube/transcript";
import { chunkTranscript, chunkPlainText } from "@/lib/youtube/chunk";
import { extractDocument, type DocumentKind } from "@/lib/documents/extract";
import { chunkDocument } from "@/lib/documents/chunk";
import { createLogger } from "@/lib/logger";
import type { IngestSourceJobData } from "@/lib/queue/types";

const log = createLogger("pipeline");

type Stage = "fetch_metadata" | "fetch_transcript" | "transcribe_audio" | "extract_text" | "chunking";

async function setStage(sourceId: mongoose.Types.ObjectId, stage: Stage, progress: number) {
  await Source.updateOne(
    { _id: sourceId },
    {
      $set: {
        status: "processing",
        "processing.state": "processing",
        "processing.stage": stage,
        "processing.progress": progress,
      },
    }
  );
}

async function markReady(sourceId: mongoose.Types.ObjectId, patch: Record<string, unknown>) {
  await Source.updateOne(
    { _id: sourceId },
    {
      $set: {
        status: "ready",
        "processing.state": "completed",
        "processing.stage": null,
        "processing.progress": 100,
        "processing.error": null,
        "processing.finishedAt": new Date(),
        ...patch,
      },
    }
  );
}

async function markFailed(sourceId: mongoose.Types.ObjectId, message: string) {
  await Source.updateOne(
    { _id: sourceId },
    {
      $set: {
        status: "failed",
        "processing.state": "failed",
        "processing.error": message,
        "processing.finishedAt": new Date(),
      },
    }
  );
}

/** Dispatcher used by the web (memory driver) and worker (BullMQ) process. */
export async function processSourceJob(data: IngestSourceJobData): Promise<void> {
  await connectMongo();
  const source = await Source.findById(data.sourceId);
  if (!source) {
    log.warn({ sourceId: data.sourceId }, "source vanished, skipping job");
    return;
  }
  if (source.status === "ready" && source.processing.state === "completed") {
    log.info({ sourceId: data.sourceId }, "already ingested, skipping");
    return;
  }
  try {
    if (source.type === "youtube") await ingestVideo(source);
    else await ingestDocument(source, source.type as DocumentKind);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await markFailed(source._id, message);
    log.error({ sourceId: data.sourceId, err: message }, "ingest failed");
    throw err;
  }
}

// Back-compatible name for the video-focused entry (PRD §49).
export const processIngestJob = processSourceJob;

async function ingestVideo(source: InstanceType<typeof Source>): Promise<void> {
  if (!source.videoId) throw new Error("Source has no videoId — cannot ingest");
  const videoId = source.videoId;

  await setStage(source._id, "fetch_metadata", 10);
  const meta = await fetchVideoMetadata(videoId);
  await Source.updateOne(
    { _id: source._id },
    {
      $set: {
        title: meta.title,
        authorName: meta.authorName,
        thumbnailUrl: meta.thumbnailUrl,
        "processing.startedAt": new Date(),
      },
    }
  );
  log.info({ sourceId: source.id, title: meta.title }, "metadata fetched");

  const manual = source.manualTranscript?.trim();
  let chunks: ReturnType<typeof chunkTranscript>;
  let transcriptSource: TranscriptSourceKey;
  let transcriptChars: number;
  let durationSec: number | undefined;

  if (manual) {
    await setStage(source._id, "chunking", 60);
    chunks = chunkPlainText(manual);
    transcriptSource = "manual";
    transcriptChars = manual.length;
  } else {
    await setStage(source._id, "fetch_transcript", 35);
    const transcript = await fetchVideoTranscriptForImport(videoId, () =>
      setStage(source._id, "transcribe_audio", 50)
    );
    const { cues } = transcript;
    await setStage(source._id, "chunking", 75);
    chunks = chunkTranscript(cues);
    transcriptSource = transcript.transcriptSource;
    transcriptChars = cues.reduce((a, c) => a + c.text.length, 0);
    durationSec = cues[cues.length - 1]?.end;
  }
  if (chunks.length === 0) throw new Error("Transcript was empty");

  await TranscriptChunk.deleteMany({ sourceId: source._id });
  if (chunks.length > 0) {
    await TranscriptChunk.insertMany(
      chunks.map((c) => ({
        sourceId: source._id,
        userId: source.userId,
        chunkIndex: c.chunkIndex,
        text: c.text,
        startTime: c.startTime,
        endTime: c.endTime,
        createdAt: new Date(),
      })),
      { ordered: false }
    );
  }

  await markReady(source._id, {
    transcriptSource,
    ...(durationSec != null ? { durationSec } : {}),
    stats: { chunkCount: chunks.length, transcriptChars },
  });
  log.info({ sourceId: source.id, chunks: chunks.length, transcriptSource }, "video ingest completed");
}

async function ingestDocument(source: InstanceType<typeof Source>, kind: DocumentKind): Promise<void> {
  const stash = await UploadStash.findOne({ sourceId: source._id });
  if (!stash) throw new Error("Upload payload missing or already processed");

  await setStage(source._id, "extract_text", 25);
  const bytes = Buffer.from(stash.data);
  const extracted = await extractDocument(kind, bytes);

  await setStage(source._id, "chunking", 65);
  const chunks = chunkDocument(extracted.pages);
  await DocumentChunk.deleteMany({ sourceId: source._id });
  if (chunks.length > 0) {
    await DocumentChunk.insertMany(
      chunks.map((c) => ({
        sourceId: source._id,
        userId: source.userId,
        chunkIndex: c.chunkIndex,
        text: c.text,
        pageStart: c.pageStart,
        pageEnd: c.pageEnd,
        createdAt: new Date(),
      })),
      { ordered: false }
    );
  }

  // Bytes are no longer needed; free the stash immediately.
  await UploadStash.deleteOne({ _id: stash._id });

  await markReady(source._id, {
    "metadata.pages": extracted.pageCount,
    stats: { chunkCount: chunks.length, transcriptChars: bytes.length },
  });
  log.info(
    { sourceId: source.id, kind, pages: extracted.pageCount, chunks: chunks.length },
    "document ingest completed"
  );
}
