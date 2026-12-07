import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const AI_PURPOSES = [
  "summarize",
  "extract_concepts",
  "answer_question",
  "tutor",
  "research",
  "generate_notes",
  "generate_course",
  "generate_lesson_content",
  "generate_quiz",
  "generate_flashcards",
  "generate_short_notes",
  "other",
] as const;

export interface IAiUsageEvent {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId?: mongoose.Types.ObjectId;
  provider: string;
  model: string;
  purpose: (typeof AI_PURPOSES)[number];
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  success: boolean;
  error?: string;
  createdAt: Date;
}

const AiUsageEventSchema = new Schema<IAiUsageEvent>(
  {
    userId: { type: String, required: true, index: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", index: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    purpose: { type: String, enum: AI_PURPOSES, required: true },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    success: { type: Boolean, default: true },
    error: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AiUsageEventSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(AiUsageEventSchema);

export const AiUsageEvent: Model<IAiUsageEvent> =
  models.AiUsageEvent || model<IAiUsageEvent>("AiUsageEvent", AiUsageEventSchema);
