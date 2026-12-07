import { connectMongo } from "@/lib/db";
import { Quiz } from "@/lib/db/models/quiz";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { submitQuizSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";

const log = createLogger("quiz-submit-route");

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function isCorrect(
  type: string,
  answer: string | undefined,
  correctAnswer: string
): boolean {
  if (!answer) return false;
  const given = normalize(answer);
  const expected = normalize(correctAnswer);
  if (type === "short_answer") {
    return given === expected || given.includes(expected) || expected.includes(given);
  }
  return given === expected;
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!rateLimit(`quiz-submit:${user.id}`, { limit: 30, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're submitting too quickly. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, submitQuizSchema);

    const quiz = await Quiz.findOne({ _id: id, userId: user.id });
    if (!quiz) throw AppError.notFound("Quiz not found");

    const results = quiz.questions.map((q, i) => {
      const answer = body.answers[i] ?? "";
      return {
        index: i,
        question: q.question,
        type: q.type,
        givenAnswer: answer,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        correct: isCorrect(q.type, answer, q.correctAnswer),
      };
    });

    const correct = results.filter((r) => r.correct).length;
    const total = results.length;
    const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

    quiz.score = {
      correct,
      total,
      percentage,
      submittedAt: new Date(),
    };
    await quiz.save();

    return jsonOk({ score: quiz.score, results });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "submit quiz failed");
    return jsonError(err);
  }
}
