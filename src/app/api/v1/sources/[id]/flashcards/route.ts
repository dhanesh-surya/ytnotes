import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { FlashcardDeck, type DeckStyle } from "@/lib/db/models/flashcard-deck";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateFlashcards, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { generateFlashcardsSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem, ContentLanguage } from "@/lib/ai/types";

const log = createLogger("flashcards-route");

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
    if (!rateLimit(`flashcards:${user.id}`, { limit: 10, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating decks too quickly. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, generateFlashcardsSchema);

    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(id, source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const provider = getAIProvider();
    const result = await generateFlashcards(
      { userId: user.id, sourceId: id },
      items,
      body.style as DeckStyle,
      body.cardCount,
      body.language as ContentLanguage
    );

    if (result.cards.length === 0) {
      throw AppError.unavailable("The AI did not produce any cards. Try again.");
    }

    const deck = await FlashcardDeck.create({
      userId: user.id,
      sourceId: source._id,
      title: result.title,
      style: result.style ?? body.style,
      cards: result.cards,
      generatedAt: new Date(),
    });

    return jsonOk({ deck: deck.toJSON(), provider: provider.id }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "generate flashcards failed");
    return jsonError(err);
  }
}
