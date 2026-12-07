import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface IUnit {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  order: number;
  resourceCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const UnitSchema = new Schema<IUnit>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    title: { type: String, required: true },
    description: { type: String },
    order: { type: Number, required: true, default: 0 },
    resourceCount: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

UnitSchema.index({ subjectId: 1, order: 1 });
applyJsonTransform(UnitSchema);

export const Unit: Model<IUnit> =
  models.Unit || model<IUnit>("Unit", UnitSchema);
