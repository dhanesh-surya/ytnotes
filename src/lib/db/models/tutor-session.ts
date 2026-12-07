import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface TutorCitation {
  ref: string;
  quote: string;
}

export interface TutorMessage {
  role: "user" | "assistant";
  content: string;
  citations: TutorCitation[];
  createdAt: Date;
}

export type TutorMode = "explain" | "socratic" | "exam" | "concise";
export type TutorLanguage = "en" | "hi";

export interface ITutorSession {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId: mongoose.Types.ObjectId;
  title: string;
  mode: TutorMode;
  language: TutorLanguage;
  messages: TutorMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const CitationSchema = new Schema(
  {
    ref: { type: String, required: true },
    quote: { type: String, default: "" },
  },
  { _id: false }
);

const MessageSchema = new Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    citations: { type: [CitationSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const TutorSessionSchema = new Schema<ITutorSession>(
  {
    userId: { type: String, required: true, index: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    title: { type: String, required: true },
    mode: { type: String, enum: ["explain", "socratic", "exam", "concise"], default: "explain" },
    language: { type: String, enum: ["en", "hi"], default: "en" },
    messages: { type: [MessageSchema], default: [] },
  },
  { timestamps: true }
);

TutorSessionSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(TutorSessionSchema);

export const TutorSession: Model<ITutorSession> =
  models.TutorSession || model<ITutorSession>("TutorSession", TutorSessionSchema);
