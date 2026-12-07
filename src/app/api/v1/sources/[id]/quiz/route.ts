import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { Quiz, type QuizQuestionType } from "@/lib/db/models/quiz";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateQuiz, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { generateQuizSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem, CourseDifficulty, ContentLanguage } from "@/lib/ai/types";

const log = createLogger("quiz-route");

async function loadContext(sourceId: string, type: string): Promise<AiContextItem[]> {
  if (type === "youtube") {
    const chunks = await TranscriptChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
    return toTranscriptItems(chunks as never);
  }
  const chunks = await DocumentChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
  return toDocumentItems(chunks as never);
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!rateLimit(`quiz:${user.id}`, { limit: 10, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating quizzes too quickly. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, generateQuizSchema);

    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(id, source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const provider = getAIProvider();
    const result = await generateQuiz(
      { userId: user.id, sourceId: id },
      items,
      body.difficulty as CourseDifficulty,
      body.questionCount,
      body.language as ContentLanguage
    );

    if (result.questions.length === 0) {
      throw AppError.unavailable("The AI did not produce any questions. Try again.");
    }

    const quiz = await Quiz.create({
      userId: user.id,
      sourceId: source._id,
      title: result.title,
      description: result.description,
      questions: result.questions.map((q) => ({
        question: q.question,
        type: q.type as QuizQuestionType,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      })),
      generatedAt: new Date(),
    });

    return jsonOk({ quiz: quiz.toJSON(), provider: provider.id }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "generate quiz failed");
    return jsonError(err);
  }
}
