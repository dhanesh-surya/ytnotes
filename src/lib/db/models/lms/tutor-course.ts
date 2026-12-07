import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const TUTOR_COURSE_STATUSES = ["draft", "processing", "ready", "published"] as const;
export type TutorCourseStatus = (typeof TUTOR_COURSE_STATUSES)[number];

export interface ITutorCourse {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  tutorId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  status: TutorCourseStatus;
  sourceCount: number;
  unitCount: number;
  totalWords: number;
  createdAt: Date;
  updatedAt: Date;
}

const TutorCourseSchema = new Schema<ITutorCourse>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    tutorId: { type: Schema.Types.ObjectId, ref: "TutorProfile", required: true, index: true },
    title: { type: String, required: true },
    description: { type: String },
    status: { type: String, enum: TUTOR_COURSE_STATUSES, required: true, default: "draft" },
    sourceCount: { type: Number, required: true, default: 0 },
    unitCount: { type: Number, required: true, default: 0 },
    totalWords: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

applyJsonTransform(TutorCourseSchema);

export const TutorCourse: Model<ITutorCourse> =
  models.TutorCourse || model<ITutorCourse>("TutorCourse", TutorCourseSchema);
