import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface IDepartment {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  name: string;
  code?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    name: { type: String, required: true },
    code: { type: String },
    description: { type: String },
  },
  { timestamps: true }
);

DepartmentSchema.index({ institutionId: 1, name: 1 }, { unique: true });
applyJsonTransform(DepartmentSchema);

export const Department: Model<IDepartment> =
  models.Department || model<IDepartment>("Department", DepartmentSchema);
