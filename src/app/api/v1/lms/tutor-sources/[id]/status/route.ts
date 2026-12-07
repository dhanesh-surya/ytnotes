import { connectMongo } from "@/lib/db";
import { TutorSource } from "@/lib/db/models/lms/tutor-source";
import { Source } from "@/lib/db/models/source";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutor-source-status");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const tutorSource = await TutorSource.findOne({ _id: id, institutionId: lms.institutionId });
    if (!tutorSource) throw AppError.notFound("Source not found");
    const source = await Source.findOne({ _id: tutorSource.sourceId });
    if (!source) throw AppError.notFound("Source data not found");
    const status = source.status === "ready" ? "ready" : source.status === "failed" ? "failed" : "processing";
    if (status !== tutorSource.status) {
      await TutorSource.updateOne({ _id: tutorSource._id }, { $set: { status, error: source.processing?.error } });
    }
    return jsonOk({ status, title: source.title, error: source.processing?.error });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get source status failed");
    return jsonError(err);
  }
}
