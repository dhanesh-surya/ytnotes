import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TutorCourse } from "@/lib/db/models/lms/tutor-course";
import { TutorSource } from "@/lib/db/models/lms/tutor-source";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { addTutorSourceSchema } from "@/lib/lms/schemas";
import { extractVideoId } from "@/lib/youtube/parse";
import { getIngestQueue } from "@/lib/queue";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";
import { createHash } from "crypto";

const log = createLogger("lms-tutor-course-sources");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = (await ctx.params).id;
    const sources = await TutorSource.find({ courseId: id, institutionId: lms.institutionId }).sort({ createdAt: 1 }).lean({ virtuals: false });
    return jsonOk({ items: sources.map((s) => ({ ...s, id: String(s._id), sourceId: String(s.sourceId) })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list tutor course sources failed");
    return jsonError(err);
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const courseId = (await ctx.params).id;
    const body = await readJson(req, addTutorSourceSchema);

    const course = await TutorCourse.findOne({ _id: courseId, institutionId: lms.institutionId });
    if (!course) throw AppError.notFound("Course not found");

    if (!body.url) throw AppError.badRequest("URL is required");

    const videoId = extractVideoId(body.url);
    const isYouTube = !!videoId;

    let sourceType = body.type;
    let url = body.url;
    if (isYouTube) {
      sourceType = "youtube";
      url = body.url;
    }

    const source = await Source.create({
      userId: lms.userId,
      type: sourceType,
      title: body.url,
      url,
      videoId: videoId || undefined,
      manualTranscript: body.manualTranscript,
      transcriptSource: body.manualTranscript ? "manual" : undefined,
      contentHash: createHash("sha256").update(`${lms.userId}:${body.url}:${Date.now()}`).digest("hex"),
      status: "queued",
      processing: { state: "queued" },
    });

    const tutorSource = await TutorSource.create({
      institutionId: lms.institutionId,
      courseId: course._id,
      sourceId: source._id,
      title: body.url,
      type: sourceType,
      status: "queued",
    });

    await TutorCourse.updateOne({ _id: course._id }, { $inc: { sourceCount: 1 } });

    const queue = await getIngestQueue();
    await queue.add({ sourceId: String(source._id) });

    return jsonOk({ source: { id: String(tutorSource._id), title: tutorSource.title, type: tutorSource.type, status: "queued" } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "add tutor source failed");
    return jsonError(err);
  }
}
