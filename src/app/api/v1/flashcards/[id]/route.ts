import { connectMongo } from "@/lib/db";
import { FlashcardDeck } from "@/lib/db/models/flashcard-deck";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { updateDeckSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("deck-detail-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const deck = await FlashcardDeck.findOne({ _id: id, userId: user.id }).lean({ virtuals: false });
    if (!deck) throw AppError.notFound("Deck not found");

    return jsonOk(deck);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get deck failed");
    return jsonError(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, updateDeckSchema);

    const deck = await FlashcardDeck.findOne({ _id: id, userId: user.id });
    if (!deck) throw AppError.notFound("Deck not found");

    if (body.title !== undefined) deck.title = body.title;
    if (body.cardIndex !== undefined) {
      const card = deck.cards[body.cardIndex];
      if (!card) throw AppError.badRequest("Card index out of range");
      if (body.color !== undefined) card.color = body.color;
      if (body.memoryCue !== undefined) card.memoryCue = body.memoryCue;
      deck.markModified("cards");
    }

    await deck.save();
    return jsonOk({ deck: deck.toJSON() });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update deck failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const deck = await FlashcardDeck.findOneAndDelete({ _id: id, userId: user.id });
    if (!deck) throw AppError.notFound("Deck not found");

    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete deck failed");
    return jsonError(err);
  }
}
