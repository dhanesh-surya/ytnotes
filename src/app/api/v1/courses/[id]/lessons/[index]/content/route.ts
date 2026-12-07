import { z } from "zod";
import { connectMongo } from "@/lib/db";
import { Course } from "@/lib/db/models/course";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateLessonContent, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem, ContentLanguage, LessonFormat } from "@/lib/ai/types";

const log = createLogger("lesson-content-route");

const bodySchema = z.object({
  language: z.enum(["en", "hi"]).default("en"),
  format: z.enum(["points", "paragraph", "mcq"]).default("paragraph"),
  words: z.number().int().min(100).max(1200).default(400),
  questionCount: z.number().int().min(3).max(15).default(8),
});

async function loadContext(sourceId: string, type: string): Promise<AiContextItem[]> {
  if (type === "youtube") {
    const chunks = await TranscriptChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
    return toTranscriptItems(chunks as never);
  }
  const chunks = await DocumentChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
  return toDocumentItems(chunks as never);
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string; index: string }> }) {
  try {
    const user = await requireUser();
    if (!rateLimit(`lesson:${user.id}`, { limit: 10, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating lesson content too quickly. Slow down a bit.");
    }
    await connectMongo();

    const { id, index: rawIndex } = await ctx.params;
    const courseId = objectId(id);
    const index = Number.parseInt(rawIndex, 10);

    const course = await Course.findOne({ _id: courseId, userId: user.id });
    if (!course) throw AppError.notFound("Course not found");
    if (Number.isNaN(index) || index < 0 || index >= course.lessons.length) {
      throw AppError.notFound("Lesson not found");
    }

    const body = await readJson(req, bodySchema);
    const language = body.language as ContentLanguage;
    const format = body.format as LessonFormat;

    const source = await Source.findOne({ _id: course.sourceId, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(String(source._id), source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const lesson = course.lessons[index];
    const provider = getAIProvider();
    const result = await generateLessonContent(
      { userId: user.id, sourceId: String(source._id) },
      {
        topic: lesson.title,
        overview: lesson.summary,
        objectives: lesson.objectives ?? [],
        difficulty: course.difficulty,
        format,
        wordLimit: body.words,
        questionCount: body.questionCount,
        chunks: items,
        language,
      }
    );

    course.set(`lessons.${index}.content`, {
      introduction: result.introduction,
      sections: result.sections,
      keyTakeaways: result.keyTakeaways,
      questions: result.questions ?? [],
      format,
      wordLimit: format === "mcq" ? body.questionCount : body.words,
      provider: provider.id,
      language,
      generatedAt: new Date(),
    });
    course.markModified("lessons");
    await course.save();

    const savedLesson = course.lessons[index];
    const savedContent = savedLesson.content;
    return jsonOk(
      {
        lesson: {
          title: savedLesson.title,
          summary: savedLesson.summary,
          objectives: savedLesson.objectives ?? [],
          sourceRef: savedLesson.sourceRef,
          content: savedContent
            ? {
                introduction: savedContent.introduction,
                sections: savedContent.sections,
                keyTakeaways: savedContent.keyTakeaways,
                questions: savedContent.questions ?? [],
                format: savedContent.format ?? "paragraph",
                wordLimit: savedContent.wordLimit ?? 400,
                provider: savedContent.provider,
                language: savedContent.language,
                generatedAt: new Date(savedContent.generatedAt).toISOString(),
              }
            : null,
        },
        provider: provider.id,
      },
      201
    );
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "generate lesson content failed");
    return jsonError(err);
  }
}
