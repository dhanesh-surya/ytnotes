import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const NOTE_STYLES = ["structured", "outline", "flashcard-friendly"] as const;
export type NoteStyle = (typeof NOTE_STYLES)[number];

export interface NoteSection {
  heading: string;
  content: string;
  keyPoints: string[];
}

export interface INote {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId: mongoose.Types.ObjectId;
  style: NoteStyle;
  title: string;
  sections: NoteSection[];
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NoteSectionSchema = new Schema(
  {
    heading: { type: String, required: true },
    content: { type: String, required: true },
    keyPoints: { type: [String], default: [] },
  },
  { _id: false }
);

const NoteSchema = new Schema<INote>(
  {
    userId: { type: String, required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    style: { type: String, enum: NOTE_STYLES, required: true, default: "structured" },
    title: { type: String, required: true },
    sections: { type: [NoteSectionSchema], required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

NoteSchema.index({ userId: 1, sourceId: 1 });
NoteSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(NoteSchema);

export const Note: Model<INote> = models.Note || model<INote>("Note", NoteSchema);
