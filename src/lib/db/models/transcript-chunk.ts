import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

/**
 * One semantic chunk of a transcript, timeline-aligned.
 * Timestamps are seconds from video start (PRD §13).
 */
export interface ITranscriptChunk {
  _id: mongoose.Types.ObjectId;
  sourceId: mongoose.Types.ObjectId;
  userId: string;
  chunkIndex: number;
  text: string;
  startTime: number;
  endTime: number;
  topic?: string;
  createdAt: Date;
}

const TranscriptChunkSchema = new Schema<ITranscriptChunk>(
  {
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    userId: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    startTime: { type: Number, required: true },
    endTime: { type: Number, required: true },
    topic: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

TranscriptChunkSchema.index({ sourceId: 1, chunkIndex: 1 }, { unique: true });
TranscriptChunkSchema.index({ userId: 1 });
applyJsonTransform(TranscriptChunkSchema);

export const TranscriptChunk: Model<ITranscriptChunk> =
  models.TranscriptChunk || model<ITranscriptChunk>("TranscriptChunk", TranscriptChunkSchema);
