import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const SUBJECT_TYPES = ["theory", "lab", "project"] as const;
export type SubjectType = (typeof SUBJECT_TYPES)[number];

export interface ISubject {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  programId: mongoose.Types.ObjectId;
  semesterId: mongoose.Types.ObjectId;
  departmentId?: mongoose.Types.ObjectId;
  name: string;
  code: string;
  type: SubjectType;
  tutorId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SubjectSchema = new Schema<ISubject>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    programId: { type: Schema.Types.ObjectId, ref: "Program", required: true, index: true },
    semesterId: { type: Schema.Types.ObjectId, ref: "Semester", required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    name: { type: String, required: true },
    code: { type: String, required: true },
    type: { type: String, enum: SUBJECT_TYPES, required: true, default: "theory" },
    tutorId: { type: Schema.Types.ObjectId, ref: "TutorProfile" },
  },
  { timestamps: true }
);

SubjectSchema.index({ semesterId: 1, code: 1 }, { unique: true });
applyJsonTransform(SubjectSchema);

export const Subject: Model<ISubject> =
  models.Subject || model<ISubject>("Subject", SubjectSchema);

/** Auto-generate a subject code from name + semester number (BR-006). */
export function generateSubjectCode(name: string, semesterNumber: number): string {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join("");
  return `${initials || "SUB"}${String(semesterNumber).padStart(2, "0")}`;
}
