import { connectMongo } from "@/lib/db";
import { Course } from "@/lib/db/models/course";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateCourse, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { createCourseSchema, listCoursesQuerySchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem, CourseDifficulty, ContentLanguage } from "@/lib/ai/types";

const log = createLogger("courses-route");

async function loadContext(sourceId: string, type: string): Promise<AiContextItem[]> {
  if (type === "youtube") {
    const chunks = await TranscriptChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
    return toTranscriptItems(chunks as never);
  }
  const chunks = await DocumentChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
  return toDocumentItems(chunks as never);
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();

    const { searchParams } = new URL(req.url);
    const query = listCoursesQuerySchema.parse(Object.fromEntries(searchParams));

    const filter = { userId: user.id };
    const [items, total] = await Promise.all([
      Course.find(filter)
        .sort({ createdAt: -1 })
        .skip(query.offset)
        .limit(query.limit)
        .lean({ virtuals: false }),
      Course.countDocuments(filter),
    ]);

    return jsonOk({ items, total, limit: query.limit, offset: query.offset });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`course:${user.id}`, { limit: 5, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating courses too quickly. Slow down a bit.");
    }
    await connectMongo();

    const body = await readJson(req, createCourseSchema);
    const source = await Source.findOne({ _id: body.sourceId, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(String(source._id), source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const difficulty = body.difficulty as CourseDifficulty;
    const language = body.language as ContentLanguage;
    const provider = getAIProvider();
    const result = await generateCourse({ userId: user.id, sourceId: String(source._id) }, items, difficulty, language);

    const course = await Course.create({
      userId: user.id,
      sourceId: source._id,
      title: result.title,
      description: result.description,
      difficulty: result.difficulty,
      lessons: result.lessons,
      estimatedMinutes: result.estimatedMinutes,
      generatedAt: new Date(),
    });

    return jsonOk({ course: course.toJSON(), provider: provider.id }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "generate course failed");
    return jsonError(err);
  }
}
