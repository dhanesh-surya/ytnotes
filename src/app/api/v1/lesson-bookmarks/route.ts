import { z } from "zod";
import { connectMongo } from "@/lib/db";
import { LessonBookmark } from "@/lib/db/models/lesson-bookmark";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lesson-bookmarks-route");

const createSchema = z.object({
  courseId: z.string().min(1),
  lessonIndex: z.number().int().min(0),
  courseTitle: z.string().min(1).max(500),
  lessonTitle: z.string().min(1).max(1000),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get("courseId");

    const filter: Record<string, unknown> = { userId: user.id };
    if (courseId) filter.courseId = courseId;

    const items = await LessonBookmark.find(filter).sort({ createdAt: -1 }).lean();
    return jsonOk({
      items: items.map((b) => ({
        id: String(b._id),
        userId: b.userId,
        courseId: String(b.courseId),
        lessonIndex: b.lessonIndex,
        courseTitle: b.courseTitle,
        lessonTitle: b.lessonTitle,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list lesson bookmarks failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();
    const body = await readJson(req, createSchema);

    const existing = await LessonBookmark.findOne({
      userId: user.id,
      courseId: body.courseId,
      lessonIndex: body.lessonIndex,
    });
    if (existing) return jsonOk({ bookmark: existing.toJSON() });

    const created = await LessonBookmark.create({
      userId: user.id,
      courseId: body.courseId,
      lessonIndex: body.lessonIndex,
      courseTitle: body.courseTitle,
      lessonTitle: body.lessonTitle,
    });
    return jsonOk({ bookmark: created.toJSON() }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create lesson bookmark failed");
    return jsonError(err);
  }
}
