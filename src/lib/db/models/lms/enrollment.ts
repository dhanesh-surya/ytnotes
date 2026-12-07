import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const ENROLLMENT_STATUSES = ["active", "completed", "dropped"] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export interface IEnrollment {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  programId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  enrolledBy?: mongoose.Types.ObjectId;
  status: EnrollmentStatus;
  progress: number;
  enrolledAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EnrollmentSchema = new Schema<IEnrollment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    programId: { type: Schema.Types.ObjectId, ref: "Program", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true, index: true },
    enrolledBy: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ENROLLMENT_STATUSES, required: true, default: "active" },
    progress: { type: Number, required: true, default: 0, min: 0, max: 100 },
    enrolledAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

EnrollmentSchema.index({ programId: 1, studentId: 1 }, { unique: true });
applyJsonTransform(EnrollmentSchema);

export const Enrollment: Model<IEnrollment> =
  models.Enrollment || model<IEnrollment>("Enrollment", EnrollmentSchema);
