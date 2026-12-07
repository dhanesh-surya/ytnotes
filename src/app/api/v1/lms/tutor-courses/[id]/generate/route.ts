import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { TutorCourse } from "@/lib/db/models/lms/tutor-course";
import { TutorSource } from "@/lib/db/models/lms/tutor-source";
import { Unit } from "@/lib/db/models/lms/unit";
import { Resource } from "@/lib/db/models/lms/resource";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { getAIProvider } from "@/lib/ai";
import type { AiContextItem } from "@/lib/ai/types";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutor-course-generate");

const MAX_CHUNKS = 120;
const MAX_CHARS = 40_000;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const courseId = objectId((await ctx.params).id);

    const course = await TutorCourse.findOne({ _id: courseId, institutionId: lms.institutionId });
    if (!course) throw AppError.notFound("Course not found");

    const tutorSources = await TutorSource.find({ courseId: course._id, status: "ready" });
    if (tutorSources.length === 0) throw AppError.badRequest("No processed sources available. Wait for sources to finish processing.");

    const allChunks: AiContextItem[] = [];
    for (const ts of tutorSources) {
      const source = await Source.findOne({ _id: ts.sourceId });
      if (!source || source.status !== "ready") continue;

      if (source.type === "youtube") {
        const chunks = await TranscriptChunk.find({ sourceId: source._id }).sort({ chunkIndex: 1 });
        allChunks.push(...chunks.map((c) => ({ text: c.text, ref: `Video ${c.startTime ? fmt(c.startTime) : ""}` })));
      } else {
        const chunks = await DocumentChunk.find({ sourceId: source._id }).sort({ chunkIndex: 1 });
        allChunks.push(...chunks.map((c) => ({ text: c.text, ref: c.pageStart ? `Page ${c.pageStart}` : "" })));
      }
    }

    if (allChunks.length === 0) throw AppError.badRequest("No content found in processed sources");

    const limitedChunks = allChunks.slice(0, MAX_CHUNKS);
    let charCount = 0;
    const budgetedChunks: AiContextItem[] = [];
    for (const c of limitedChunks) {
      charCount += c.text.length;
      if (charCount > MAX_CHARS) break;
      budgetedChunks.push(c);
    }

    log.info({ courseId: String(courseId), totalChunks: allChunks.length, usedChunks: budgetedChunks.length, chars: charCount }, "generating course content");

    const provider = getAIProvider();
    const result = await Promise.race([
      provider.generateCourse({
        chunks: budgetedChunks,
        difficulty: "intermediate",
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(AppError.unavailable("Generation timed out — try with fewer sources")), 90_000)),
    ]);

    await Unit.deleteMany({ institutionId: lms.institutionId, subjectId: course._id });

    let order = 0;
    for (const lesson of result.data.lessons) {
      const unit = await Unit.create({
        institutionId: lms.institutionId,
        subjectId: course._id,
        title: lesson.title,
        description: lesson.summary,
        order: order++,
        resourceCount: 0,
      });

      let resOrder = 0;
      await Resource.create({
        institutionId: lms.institutionId,
        unitId: unit._id,
        title: "Summary",
        type: "text",
        content: lesson.summary,
        order: resOrder++,
      });

      if (lesson.objectives?.length) {
        await Resource.create({
          institutionId: lms.institutionId,
          unitId: unit._id,
          title: "Key Objectives",
          type: "text",
          content: lesson.objectives.map((o: string) => `- ${o}`).join("\n"),
          order: resOrder++,
        });
      }

      await Unit.updateOne({ _id: unit._id }, { $set: { resourceCount: resOrder } });
    }

    await TutorCourse.updateOne(
      { _id: course._id },
      { $set: { status: "ready", unitCount: order, totalWords: budgetedChunks.reduce((a, c) => a + c.text.split(/\s+/).length, 0) } }
    );

    return jsonOk({
      course: { id: String(course._id), status: "ready", unitCount: order },
      message: `Generated ${order} units from ${tutorSources.length} sources`,
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "generate course content failed");
    return jsonError(err);
  }
}

function fmt(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
