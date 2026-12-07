import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const TUTOR_SOURCE_STATUSES = ["queued", "processing", "ready", "failed"] as const;
export type TutorSourceStatus = (typeof TUTOR_SOURCE_STATUSES)[number];

export interface ITutorSource {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  sourceId: mongoose.Types.ObjectId;
  title: string;
  type: string;
  status: TutorSourceStatus;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TutorSourceSchema = new Schema<ITutorSource>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "TutorCourse", required: true, index: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true, index: true },
    title: { type: String, required: true },
    type: { type: String, required: true },
    status: { type: String, enum: TUTOR_SOURCE_STATUSES, required: true, default: "queued" },
    error: { type: String },
  },
  { timestamps: true }
);

applyJsonTransform(TutorSourceSchema);

export const TutorSource: Model<ITutorSource> =
  models.TutorSource || model<ITutorSource>("TutorSource", TutorSourceSchema);
