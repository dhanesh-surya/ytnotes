import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const QUIZ_QUESTION_TYPES = ["multiple_choice", "true_false", "short_answer"] as const;
export type QuizQuestionType = (typeof QUIZ_QUESTION_TYPES)[number];

export interface QuizQuestion {
  question: string;
  type: QuizQuestionType;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizScore {
  correct: number;
  total: number;
  percentage: number;
  submittedAt: Date;
}

export interface IQuiz {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  questions: QuizQuestion[];
  score?: QuizScore;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const QuizQuestionSchema = new Schema(
  {
    question: { type: String, required: true },
    type: { type: String, enum: QUIZ_QUESTION_TYPES, required: true, default: "multiple_choice" },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const QuizSchema = new Schema<IQuiz>(
  {
    userId: { type: String, required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    questions: { type: [QuizQuestionSchema], required: true },
    score: {
      correct: { type: Number },
      total: { type: Number },
      percentage: { type: Number },
      submittedAt: { type: Date },
    },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

QuizSchema.index({ userId: 1, sourceId: 1 });
QuizSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(QuizSchema);

export const Quiz: Model<IQuiz> = models.Quiz || model<IQuiz>("Quiz", QuizSchema);
