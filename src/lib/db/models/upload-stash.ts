import mongoose, { Schema, model, models, type Model } from "mongoose";

/**
 * Raw uploaded file bytes, held only until the ingest worker extracts text.
 * TTL index garbage-collects anything stranded by a crash/restart.
 */
interface IUploadStash {
  _id: mongoose.Types.ObjectId;
  sourceId: mongoose.Types.ObjectId;
  data: Buffer;
  expiresAt: Date;
}

const UploadStashSchema = new Schema<IUploadStash>(
  {
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true, unique: true },
    data: { type: Buffer, required: true },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 60 * 60 * 1000) },
  },
  { timestamps: false }
);

UploadStashSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const UploadStash: Model<IUploadStash> =
  models.UploadStash || model<IUploadStash>("UploadStash", UploadStashSchema);
