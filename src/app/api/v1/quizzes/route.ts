import { connectMongo } from "@/lib/db";
import { Quiz } from "@/lib/db/models/quiz";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError } from "@/lib/api";
import { listQuizzesQuerySchema } from "@/lib/api/schemas";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();

    const { searchParams } = new URL(req.url);
    const query = listQuizzesQuerySchema.parse(Object.fromEntries(searchParams));

    const filter = { userId: user.id };
    const [items, total] = await Promise.all([
      Quiz.find(filter)
        .sort({ createdAt: -1 })
        .skip(query.offset)
        .limit(query.limit)
        .select("-questions.correctAnswer -questions.explanation")
        .lean({ virtuals: false }),
      Quiz.countDocuments(filter),
    ]);

    return jsonOk({ items, total, limit: query.limit, offset: query.offset });
  } catch (err) {
    return jsonError(err);
  }
}
