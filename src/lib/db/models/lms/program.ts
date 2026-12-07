import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const PROGRAM_STATUSES = ["draft", "active", "archived"] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

export interface IProgram {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  departmentId?: mongoose.Types.ObjectId;
  degree: string;
  name: string;
  termType: string;
  durationMonths: number;
  startDate: Date;
  endDate: Date;
  status: ProgramStatus;
  tutorIds: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const ProgramSchema = new Schema<IProgram>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    degree: { type: String, required: true },
    name: { type: String, required: true },
    termType: { type: String, required: true, default: "semester" },
    durationMonths: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: PROGRAM_STATUSES, default: "draft" },
    tutorIds: [{ type: Schema.Types.ObjectId, ref: "TutorProfile" }],
  },
  { timestamps: true }
);

ProgramSchema.index({ institutionId: 1, status: 1 });
applyJsonTransform(ProgramSchema);

export const Program: Model<IProgram> =
  models.Program || model<IProgram>("Program", ProgramSchema);

/** End date = start + durationMonths (BR-002). */
export function computeEndDate(startDate: Date, durationMonths: number): Date {
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + durationMonths);
  end.setDate(end.getDate() - 1);
  return end;
}
