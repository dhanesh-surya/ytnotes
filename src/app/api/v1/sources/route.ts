import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { getIngestQueue } from "@/lib/queue";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { createSourceSchema, listSourcesQuerySchema } from "@/lib/api/schemas";
import { extractVideoId } from "@/lib/youtube/parse";
import { rateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();

    const { searchParams } = new URL(req.url);
    const query = listSourcesQuerySchema.parse(Object.fromEntries(searchParams));

    const filter: Record<string, unknown> = { userId: user.id };
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      Source.find(filter)
        .sort({ createdAt: -1 })
        .skip(query.offset)
        .limit(query.limit)
        .select("-summaries -concepts")
        .lean({ virtuals: false }),
      Source.countDocuments(filter),
    ]);

    const dto = items.map((s) => ({
      id: String(s._id),
      userId: s.userId,
      type: s.type,
      title: s.title,
      url: s.url,
      videoId: s.videoId,
      authorName: s.authorName,
      thumbnailUrl: s.thumbnailUrl,
      durationSec: s.durationSec,
      metadata: s.metadata,
      status: s.status,
      processing: s.processing,
      stats: s.stats,
      createdAt: s.createdAt,
    }));

    return jsonOk({ items: dto, total, limit: query.limit, offset: query.offset });
  } catch (err) {
    if (err instanceof AppError) return jsonError(err);
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`create-source:${user.id}`, { limit: 10, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("Source import quota reached. Try again in a minute.");
    }
    await connectMongo();

    const body = await readJson(req, createSourceSchema);
    const videoId = extractVideoId(body.url);
    if (!videoId) throw AppError.badRequest("Could not parse a YouTube video id from that URL");

    const existing = await Source.findOne({ userId: user.id, videoId }).sort({ createdAt: -1 });
    if (existing && existing.status !== "failed") {
      return jsonOk({
        duplicate: true,
        sourceId: String(existing._id),
        message: "You already imported this video",
      });
    }
    if (existing && existing.status === "failed") {
      existing.status = "queued";
      existing.processing = { state: "queued", progress: 0, queuedAt: new Date(), error: undefined };
      await existing.save();
      const q = await getIngestQueue();
      const { jobId } = await q.add({ sourceId: String(existing._id) });
      existing.processing.jobId = jobId;
      await existing.save();
      return jsonOk({ duplicate: false, retried: true, sourceId: String(existing._id) });
    }

    const source = await Source.create({
      userId: user.id,
      type: "youtube",
      url: body.url.trim(),
      videoId,
      title: `YouTube video ${videoId}`,
      status: "queued",
      processing: { state: "queued", progress: 0, queuedAt: new Date() },
    });

    const q = await getIngestQueue();
    const { jobId } = await q.add({ sourceId: String(source._id) });
    await Source.updateOne({ _id: source._id }, { $set: { "processing.jobId": jobId } });

    return jsonOk({ duplicate: false, sourceId: String(source._id) }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
