import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface IStudentProfile {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  userId?: string;
  name: string;
  email: string;
  departmentId?: mongoose.Types.ObjectId;
  degreeLevel?: string;
  semester?: number;
  cgpa?: number;
  attendance?: number;
  status: "invited" | "active" | "disabled";
  createdAt: Date;
  updatedAt: Date;
}

const StudentProfileSchema = new Schema<IStudentProfile>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    userId: { type: String, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    degreeLevel: { type: String },
    semester: { type: Number },
    cgpa: { type: Number },
    attendance: { type: Number },
    status: { type: String, enum: ["invited", "active", "disabled"], default: "invited" },
  },
  { timestamps: true }
);

StudentProfileSchema.index({ institutionId: 1, email: 1 }, { unique: true });
applyJsonTransform(StudentProfileSchema);

export const StudentProfile: Model<IStudentProfile> =
  models.StudentProfile || model<IStudentProfile>("StudentProfile", StudentProfileSchema);
