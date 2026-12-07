import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const LMS_ROLES = ["admin", "tutor", "student"] as const;
export type LmsRole = (typeof LMS_ROLES)[number];

export interface IMembership {
  _id: mongoose.Types.ObjectId;
  userId: string;
  institutionId: mongoose.Types.ObjectId;
  role: LmsRole;
  status: "active" | "invited" | "disabled";
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSchema = new Schema<IMembership>(
  {
    userId: { type: String, required: true, index: true },
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    role: { type: String, enum: LMS_ROLES, required: true },
    status: { type: String, enum: ["active", "invited", "disabled"], default: "active" },
  },
  { timestamps: true }
);

MembershipSchema.index({ userId: 1, institutionId: 1 }, { unique: true });
applyJsonTransform(MembershipSchema);

export const Membership: Model<IMembership> =
  models.Membership || model<IMembership>("Membership", MembershipSchema);
