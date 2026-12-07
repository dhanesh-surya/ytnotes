import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const COURSE_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type CourseDifficulty = (typeof COURSE_DIFFICULTIES)[number];

export interface LessonSection {
  heading: string;
  body: string;
}

export interface LessonQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface LessonContent {
  introduction: string;
  sections: LessonSection[];
  keyTakeaways: string[];
  questions: LessonQuestion[];
  format: string;
  wordLimit: number;
  provider: string;
  language: string;
  generatedAt: Date;
}

export interface CourseLesson {
  title: string;
  summary: string;
  objectives: string[];
  sourceRef?: string;
  content?: LessonContent | null;
}

export interface ICourse {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  difficulty: CourseDifficulty;
  lessons: CourseLesson[];
  estimatedMinutes: number;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LessonSectionSchema = new Schema(
  {
    heading: { type: String, required: true },
    body: { type: String, required: true },
  },
  { _id: false }
);

const LessonQuestionSchema = new Schema(
  {
    question: { type: String, required: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const LessonContentSchema = new Schema(
  {
    introduction: { type: String, default: "" },
    sections: { type: [LessonSectionSchema], default: [] },
    keyTakeaways: { type: [String], default: [] },
    questions: { type: [LessonQuestionSchema], default: [] },
    format: { type: String, default: "paragraph" },
    wordLimit: { type: Number, default: 400 },
    provider: { type: String, default: "" },
    language: { type: String, default: "en" },
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CourseLessonSchema = new Schema(
  {
    title: { type: String, required: true },
    summary: { type: String, required: true },
    objectives: { type: [String], default: [] },
    sourceRef: { type: String },
    content: { type: LessonContentSchema, default: null },
  },
  { _id: false }
);

export { LessonSectionSchema, LessonContentSchema, LessonQuestionSchema };

const CourseSchema = new Schema<ICourse>(
  {
    userId: { type: String, required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    difficulty: { type: String, enum: COURSE_DIFFICULTIES, required: true, default: "beginner" },
    lessons: { type: [CourseLessonSchema], required: true },
    estimatedMinutes: { type: Number, required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

CourseSchema.index({ userId: 1, sourceId: 1 });
CourseSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(CourseSchema);

export const Course: Model<ICourse> = models.Course || model<ICourse>("Course", CourseSchema);
