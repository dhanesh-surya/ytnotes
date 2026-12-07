import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface IInstitution {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionSchema = new Schema<IInstitution>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

applyJsonTransform(InstitutionSchema);

export const Institution: Model<IInstitution> =
  models.Institution || model<IInstitution>("Institution", InstitutionSchema);
