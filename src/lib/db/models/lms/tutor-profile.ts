import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface ITutorProfile {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  userId?: string;
  name: string;
  email: string;
  departmentId?: mongoose.Types.ObjectId;
  employeeId?: string;
  faculty?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TutorProfileSchema = new Schema<ITutorProfile>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    userId: { type: String, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    employeeId: { type: String },
    faculty: { type: String },
  },
  { timestamps: true }
);

TutorProfileSchema.index({ institutionId: 1, email: 1 }, { unique: true });
applyJsonTransform(TutorProfileSchema);

export const TutorProfile: Model<ITutorProfile> =
  models.TutorProfile || model<ITutorProfile>("TutorProfile", TutorProfileSchema);
