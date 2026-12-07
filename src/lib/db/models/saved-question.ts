import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface ISavedQuestion {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId?: mongoose.Types.ObjectId | null;
  quizId?: mongoose.Types.ObjectId | null;
  question: string;
  type: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  language?: string;
  labels: string[];
  createdAt: Date;
  updatedAt: Date;
}

const SavedQuestionSchema = new Schema<ISavedQuestion>(
  {
    userId: { type: String, required: true, index: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", default: null },
    quizId: { type: Schema.Types.ObjectId, ref: "Quiz", default: null },
    question: { type: String, required: true },
    type: { type: String, required: true, default: "multiple_choice" },
    options: [{ type: String }],
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
    language: { type: String, default: "en" },
    labels: [{ type: String }],
  },
  { timestamps: true }
);

SavedQuestionSchema.index({ userId: 1, createdAt: -1 });
SavedQuestionSchema.index({ userId: 1, labels: 1 });
applyJsonTransform(SavedQuestionSchema);

export const SavedQuestion: Model<ISavedQuestion> =
  models.SavedQuestion || model<ISavedQuestion>("SavedQuestion", SavedQuestionSchema);
