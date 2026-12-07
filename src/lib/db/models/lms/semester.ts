import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface ISemester {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  programId: mongoose.Types.ObjectId;
  number: number;
  name: string;
  startDate: Date;
  endDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SemesterSchema = new Schema<ISemester>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    programId: { type: Schema.Types.ObjectId, ref: "Program", required: true, index: true },
    number: { type: Number, required: true, min: 1 },
    name: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
  },
  { timestamps: true }
);

SemesterSchema.index({ programId: 1, number: 1 }, { unique: true });
applyJsonTransform(SemesterSchema);

export const Semester: Model<ISemester> =
  models.Semester || model<ISemester>("Semester", SemesterSchema);

/** Split a program's date range into N equal semesters (BR-002). */
export function computeSemesterRanges(
  startDate: Date,
  endDate: Date,
  count: number
): { startDate: Date; endDate: Date }[] {
  const totalMs = endDate.getTime() - startDate.getTime();
  const per = Math.floor(totalMs / Math.max(1, count));
  return Array.from({ length: count }, (_, i) => ({
    startDate: new Date(startDate.getTime() + i * per),
    endDate: i === count - 1 ? new Date(endDate) : new Date(startDate.getTime() + (i + 1) * per - 1),
  }));
}
