import { connectMongo } from "@/lib/db";
import { ShortNote } from "@/lib/db/models/short-note";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateShortNotes } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { selectContextChunks } from "@/lib/ai/types";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { extendShortNoteSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem } from "@/lib/ai/types";

const log = createLogger("extend-short-notes-route");

async function loadAllContext(sourceId: string, type: string): Promise<AiContextItem[]> {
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
    if (!rateLimit(`short-notes-extend:${user.id}`, { limit: 30, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're extending short notes too quickly. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const { topicCount } = await readJson(req, extendShortNoteSchema);

    const doc = await ShortNote.findOne({ _id: id, userId: user.id });
    if (!doc) throw AppError.notFound("Short notes not found");

    const source = await Source.findOne({ _id: doc.sourceId, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");

    const allItems = await loadAllContext(String(source._id), source.type);
    if (allItems.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const cursor = doc.coveredChunks ?? 0;
    const remaining = cursor < allItems.length ? allItems.slice(cursor) : allItems;
    const { selected } = selectContextChunks(remaining);
    const nextCovered = cursor < allItems.length ? cursor + selected.length : allItems.length;

    const existingTitles = (doc.topics ?? []).map((t) => t.title);
    const existingSet = new Set(existingTitles.map((t) => t.trim().toLowerCase()));

    const { data } = await generateShortNotes(
      { userId: user.id, sourceId: String(source._id) },
      {
        chunks: selected,
        topicCount,
        existingTopics: existingTitles,
        language: doc.language === "hi" ? "hi" : "en",
      }
    );

    const newTopics = data.topics.filter((t) => !existingSet.has(t.title.trim().toLowerCase()));
    doc.topics.push(...newTopics);
    doc.coveredChunks = nextCovered;
    doc.totalChunks = allItems.length;
    doc.hasMore = data.hasMore || nextCovered < allItems.length || newTopics.length >= topicCount;
    await doc.save();

    return jsonOk({
      shortNote: {
        ...doc.toJSON(),
        sourceTitle: source.title,
        sourceType: source.type,
      },
      addedCount: newTopics.length,
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "extend short notes failed");
    return jsonError(err);
  }
}
