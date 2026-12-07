import { connectMongo } from "@/lib/db";
import { SavedQuestion } from "@/lib/db/models/saved-question";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import { z } from "zod";

const log = createLogger("saved-questions-route");

const saveQuestionSchema = z.object({
  question: z.string().min(1).max(5000),
  type: z.string().default("multiple_choice"),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().min(1).max(2000),
  explanation: z.string().max(5000).default(""),
  sourceId: z.string().optional(),
  quizId: z.string().optional(),
  language: z.enum(["en", "hi"]).default("en"),
  labels: z.array(z.string().max(50)).max(10).default([]),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();

    const { searchParams } = new URL(req.url);
    const label = searchParams.get("label");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    const filter: Record<string, unknown> = { userId: user.id };
    if (label) filter.labels = label;

    const [raw, total] = await Promise.all([
      SavedQuestion.find(filter)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      SavedQuestion.countDocuments(filter),
    ]);

    const items = raw.map((q) => ({
      id: String(q._id),
      userId: q.userId,
      sourceId: q.sourceId ? String(q.sourceId) : undefined,
      quizId: q.quizId ? String(q.quizId) : undefined,
      question: q.question,
      type: q.type,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      language: q.language,
      labels: q.labels,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
    }));

    return jsonOk({ items, total, limit, offset });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`saved-q:${user.id}`, { limit: 60, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're saving questions too quickly.");
    }
    await connectMongo();

    const body = await readJson(req, saveQuestionSchema);

    const saved = await SavedQuestion.create({
      userId: user.id,
      question: body.question,
      type: body.type,
      options: body.options,
      correctAnswer: body.correctAnswer,
      explanation: body.explanation,
      sourceId: body.sourceId || undefined,
      quizId: body.quizId || undefined,
      language: body.language,
      labels: body.labels,
    });

    return jsonOk({ saved: saved.toJSON() }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "save question failed");
    return jsonError(err);
  }
}
