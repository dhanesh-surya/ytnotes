import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export const RESOURCE_TYPES = ["file", "url", "video", "audio", "text"] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export interface IResource {
  _id: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId;
  title: string;
  type: ResourceType;
  url?: string;
  content?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  duration?: number;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const ResourceSchema = new Schema<IResource>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: "Unit", required: true, index: true },
    title: { type: String, required: true },
    type: { type: String, enum: RESOURCE_TYPES, required: true },
    url: { type: String },
    content: { type: String },
    fileName: { type: String },
    fileSize: { type: Number },
    mimeType: { type: String },
    duration: { type: Number },
    order: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

ResourceSchema.index({ unitId: 1, order: 1 });
applyJsonTransform(ResourceSchema);

export const Resource: Model<IResource> =
  models.Resource || model<IResource>("Resource", ResourceSchema);
