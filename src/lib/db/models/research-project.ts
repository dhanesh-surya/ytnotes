import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";

export interface ResearchCitation {
  ref: string;
  quote: string;
}

export interface ResearchFinding {
  question: string;
  answer: string;
  citations: ResearchCitation[];
  createdAt: Date;
}

export interface IResearchProject {
  _id: mongoose.Types.ObjectId;
  userId: string;
  title: string;
  sourceIds: mongoose.Types.ObjectId[];
  findings: ResearchFinding[];
  createdAt: Date;
  updatedAt: Date;
}

const CitationSchema = new Schema(
  {
    ref: { type: String, required: true },
    quote: { type: String, default: "" },
  },
  { _id: false }
);

const FindingSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
    citations: { type: [CitationSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ResearchProjectSchema = new Schema<IResearchProject>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    sourceIds: [{ type: Schema.Types.ObjectId, ref: "Source" }],
    findings: { type: [FindingSchema], default: [] },
  },
  { timestamps: true }
);

ResearchProjectSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(ResearchProjectSchema);

export const ResearchProject: Model<IResearchProject> =
  models.ResearchProject || model<IResearchProject>("ResearchProject", ResearchProjectSchema);
