import { connectMongo } from "@/lib/db";
import { Quiz } from "@/lib/db/models/quiz";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("quiz-detail-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const quiz = await Quiz.findOne({ _id: id, userId: user.id })
      .select("-questions.correctAnswer -questions.explanation")
      .lean({ virtuals: false });
    if (!quiz) throw AppError.notFound("Quiz not found");

    return jsonOk(quiz);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get quiz failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const quiz = await Quiz.findOneAndDelete({ _id: id, userId: user.id });
    if (!quiz) throw AppError.notFound("Quiz not found");

    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete quiz failed");
    return jsonError(err);
  }
}
