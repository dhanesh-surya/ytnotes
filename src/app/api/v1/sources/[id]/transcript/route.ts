import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { getIngestQueue } from "@/lib/queue";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { attachTranscriptSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";

const log = createLogger("attach-transcript-route");

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!rateLimit(`attach-transcript:${user.id}`, { limit: 10, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're submitting transcripts too quickly. Slow down a bit.");
    }
    await connectMongo();

    const id = objectId((await ctx.params).id);
    const body = await readJson(req, attachTranscriptSchema);

    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.type !== "youtube") {
      throw AppError.badRequest("Only YouTube sources can have a transcript pasted");
    }

    source.manualTranscript = body.transcript;
    source.status = "queued";
    source.processing = { state: "queued", progress: 0, queuedAt: new Date() };
    await source.save();

    const q = await getIngestQueue();
    const { jobId } = await q.add({ sourceId: String(source._id) });
    await Source.updateOne({ _id: source._id }, { $set: { "processing.jobId": jobId } });

    log.info({ sourceId: source.id }, "manual transcript attached, re-queued");
    return jsonOk({ sourceId: String(source._id), status: "queued" }, 202);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "attach transcript failed");
    return jsonError(err);
  }
}
