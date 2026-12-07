import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

/**
 * Chunk of an uploaded document. Page numbers are 1-based when the format
 * supports them (PDF); pageless formats (TXT/DOCX) use a single page span.
 */
export interface IDocumentChunk {
  _id: mongoose.Types.ObjectId;
  sourceId: mongoose.Types.ObjectId;
  userId: string;
  chunkIndex: number;
  text: string;
  pageStart?: number;
  pageEnd?: number;
  createdAt: Date;
}

const DocumentChunkSchema = new Schema<IDocumentChunk>(
  {
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    userId: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    pageStart: { type: Number },
    pageEnd: { type: Number },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

DocumentChunkSchema.index({ sourceId: 1, chunkIndex: 1 }, { unique: true });
DocumentChunkSchema.index({ userId: 1 });
applyJsonTransform(DocumentChunkSchema);

export const DocumentChunk: Model<IDocumentChunk> =
  models.DocumentChunk || model<IDocumentChunk>("DocumentChunk", DocumentChunkSchema);
