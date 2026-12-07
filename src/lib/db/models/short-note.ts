import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface IShortNoteQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface IShortNoteTopic {
  title: string;
  summary: string;
  subtopics: string[];
  keyPoints: string[];
  questions: IShortNoteQuestion[];
  sourceRef?: string;
}

export interface IShortNote {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId: mongoose.Types.ObjectId;
  title: string;
  overview: string;
  language: "en" | "hi";
  topics: IShortNoteTopic[];
  coveredChunks: number;
  totalChunks: number;
  hasMore: boolean;
  provider: string;
  model: string;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ShortNoteQuestionSchema = new Schema<IShortNoteQuestion>(
  {
    question: { type: String, required: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const ShortNoteTopicSchema = new Schema<IShortNoteTopic>(
  {
    title: { type: String, required: true },
    summary: { type: String, required: true },
    subtopics: { type: [String], default: [] },
    keyPoints: { type: [String], default: [] },
    questions: { type: [ShortNoteQuestionSchema], default: [] },
    sourceRef: { type: String },
  },
  { _id: false }
);

const ShortNoteSchema = new Schema<IShortNote>(
  {
    userId: { type: String, required: true, index: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true, index: true },
    title: { type: String, required: true },
    overview: { type: String, default: "" },
    language: { type: String, enum: ["en", "hi"], default: "en" },
    topics: { type: [ShortNoteTopicSchema], default: [] },
    coveredChunks: { type: Number, default: 0 },
    totalChunks: { type: Number, default: 0 },
    hasMore: { type: Boolean, default: false },
    provider: { type: String, default: "" },
    model: { type: String, default: "" },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ShortNoteSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(ShortNoteSchema);

export const ShortNote: Model<IShortNote> =
  models.ShortNote || model<IShortNote>("ShortNote", ShortNoteSchema);
