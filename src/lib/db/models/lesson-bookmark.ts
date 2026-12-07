import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface ILessonBookmark {
  _id: mongoose.Types.ObjectId;
  userId: string;
  courseId: mongoose.Types.ObjectId;
  lessonIndex: number;
  courseTitle: string;
  lessonTitle: string;
  createdAt: Date;
  updatedAt: Date;
}

const LessonBookmarkSchema = new Schema<ILessonBookmark>(
  {
    userId: { type: String, required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    lessonIndex: { type: Number, required: true },
    courseTitle: { type: String, required: true },
    lessonTitle: { type: String, required: true },
  },
  { timestamps: true }
);

LessonBookmarkSchema.index({ userId: 1, courseId: 1, lessonIndex: 1 }, { unique: true });
LessonBookmarkSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(LessonBookmarkSchema);

export const LessonBookmark: Model<ILessonBookmark> =
  models.LessonBookmark || model<ILessonBookmark>("LessonBookmark", LessonBookmarkSchema);
