import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const SOURCE_TYPES = ["youtube", "pdf", "docx", "txt"] as const;
export const SOURCE_STATUSES = ["queued", "processing", "ready", "failed"] as const;
export const SUMMARY_STYLES = ["quick", "standard", "detailed", "exam"] as const;
export type SummaryStyleKey = (typeof SUMMARY_STYLES)[number];
export const TRANSCRIPT_SOURCES = ["captions", "manual", "speech_to_text"] as const;
export type TranscriptSourceKey = (typeof TRANSCRIPT_SOURCES)[number];

export const PROCESSING_STAGES = [
  "fetch_metadata",
  "fetch_transcript",
  "transcribe_audio",
  "extract_text",
  "chunking",
] as const;

export interface SourceProcessing {
  state: "queued" | "processing" | "completed" | "failed";
  stage?: string;
  progress: number;
  error?: string;
  jobId?: string;
  queuedAt?: Date;
  startedAt?: Date;
  finishedAt?: Date;
}

export interface SourceSummaryDoc {
  text: string;
  keyPoints: string[];
  provider: string;
  model: string;
  generatedAt: Date;
}

export interface ISource {
  _id: mongoose.Types.ObjectId;
  userId: string;
  type: (typeof SOURCE_TYPES)[number];
  title: string;
  url: string;
  videoId?: string;
  authorName?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  language?: string;
  contentHash?: string;
  manualTranscript?: string;
  transcriptSource?: TranscriptSourceKey;
  metadata?: {
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    pages?: number;
  };
  status: (typeof SOURCE_STATUSES)[number];
  processing: SourceProcessing;
  stats?: { chunkCount?: number; transcriptChars?: number };
  summaries?: Partial<Record<SummaryStyleKey, SourceSummaryDoc>>;
  concepts?: { name: string; definition: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const SummaryDocSchema = new Schema(
  {
    text: { type: String },
    keyPoints: { type: [String] },
    provider: { type: String },
    model: { type: String },
    generatedAt: { type: Date },
  },
  { _id: false }
);

const SourceSchema = new Schema<ISource>(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: SOURCE_TYPES, required: true, default: "youtube" },
    title: { type: String, required: true },
    // Video sources: absolute YouTube URL. Document sources: synthetic
    // blnk://documents/<id> pointer (no file hosting in MVP).
    url: { type: String, required: true },
    videoId: { type: String, index: true },
    authorName: { type: String },
    thumbnailUrl: { type: String },
    durationSec: { type: Number },
    language: { type: String },
    contentHash: { type: String },
    manualTranscript: { type: String },
    transcriptSource: { type: String, enum: TRANSCRIPT_SOURCES },
    metadata: {
      fileName: { type: String },
      mimeType: { type: String },
      sizeBytes: { type: Number },
      pages: { type: Number },
    },
    status: { type: String, enum: SOURCE_STATUSES, default: "queued" },
    processing: {
      state: {
        type: String,
        enum: ["queued", "processing", "completed", "failed"],
        default: "queued",
      },
      stage: { type: String },
      progress: { type: Number, default: 0 },
      error: { type: String },
      jobId: { type: String },
      queuedAt: { type: Date },
      startedAt: { type: Date },
      finishedAt: { type: Date },
    },
    stats: {
      chunkCount: { type: Number },
      transcriptChars: { type: Number },
    },
    summaries: {
      quick: SummaryDocSchema,
      standard: SummaryDocSchema,
      detailed: SummaryDocSchema,
      exam: SummaryDocSchema,
    },
    concepts: [
      {
        name: { type: String },
        definition: { type: String },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

SourceSchema.index({ userId: 1, type: 1, createdAt: -1 });
SourceSchema.index({ status: 1, createdAt: -1 });
export const sourceContentHashIndex = { userId: 1, contentHash: 1 } as const;
export const sourceContentHashIndexOptions = {
  name: "source_user_content_hash_unique",
  unique: true,
  partialFilterExpression: { contentHash: { $type: "string" } },
};

SourceSchema.index(sourceContentHashIndex, sourceContentHashIndexOptions);
applyJsonTransform(SourceSchema);

export const Source: Model<ISource> = models.Source || model<ISource>("Source", SourceSchema);
