import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface IProgress {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  resourceId: mongoose.Types.ObjectId;
  completed: boolean;
  completedAt?: Date;
  timeSpent: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProgressSchema = new Schema<IProgress>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true, index: true },
    resourceId: { type: Schema.Types.ObjectId, ref: "Resource", required: true, index: true },
    completed: { type: Boolean, required: true, default: false },
    completedAt: { type: Date },
    timeSpent: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

ProgressSchema.index({ studentId: 1, resourceId: 1 }, { unique: true });
applyJsonTransform(ProgressSchema);

export const Progress: Model<IProgress> =
  models.Progress || model<IProgress>("Progress", ProgressSchema);
