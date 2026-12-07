import { connectMongo } from "@/lib/db";
import { FlashcardDeck } from "@/lib/db/models/flashcard-deck";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError } from "@/lib/api";
import { listDecksQuerySchema } from "@/lib/api/schemas";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();

    const { searchParams } = new URL(req.url);
    const query = listDecksQuerySchema.parse(Object.fromEntries(searchParams));

    const filter = { userId: user.id };
    const [items, total] = await Promise.all([
      FlashcardDeck.find(filter)
        .sort({ createdAt: -1 })
        .skip(query.offset)
        .limit(query.limit)
        .lean({ virtuals: false }),
      FlashcardDeck.countDocuments(filter),
    ]);

    return jsonOk({ items, total, limit: query.limit, offset: query.offset });
  } catch (err) {
    return jsonError(err);
  }
}
