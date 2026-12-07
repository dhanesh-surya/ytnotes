import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { ShortNote } from "@/lib/db/models/short-note";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateShortNotes } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { selectContextChunks } from "@/lib/ai/types";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { createShortNoteSchema, listCoursesQuerySchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem } from "@/lib/ai/types";

const log = createLogger("short-notes-route");

async function loadAllContext(sourceId: string, type: string): Promise<AiContextItem[]> {
  if (type === "youtube") {
    const chunks = await TranscriptChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
    return toTranscriptItems(chunks as never);
  }
  const chunks = await DocumentChunk.find({ sourceId }).sort({ chunkIndex: 1 }).lean();
  return toDocumentItems(chunks as never);
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();
    const { searchParams } = new URL(req.url);
    const { limit, offset } = listCoursesQuerySchema.parse(Object.fromEntries(searchParams));

    const [raw, total] = await Promise.all([
      ShortNote.find({ userId: user.id }).sort({ createdAt: -1 }).skip(offset).limit(limit).lean(),
      ShortNote.countDocuments({ userId: user.id }),
    ]);

    const sourceIds = [...new Set(raw.map((n) => String(n.sourceId)))];
    const sources = await Source.find({ _id: { $in: sourceIds } })
      .select("title type")
      .lean();
    const sourceMap = new Map(sources.map((s) => [String(s._id), { title: s.title, type: s.type }]));

    const items = raw.map((n) => {
      const src = sourceMap.get(String(n.sourceId));
      return {
        id: String(n._id),
        userId: n.userId,
        sourceId: String(n.sourceId),
        title: n.title,
        overview: n.overview,
        language: n.language,
        topics: n.topics ?? [],
        coveredChunks: n.coveredChunks ?? 0,
        totalChunks: n.totalChunks ?? 0,
        hasMore: Boolean(n.hasMore),
        provider: n.provider,
        model: n.model,
        generatedAt: n.generatedAt instanceof Date ? n.generatedAt.toISOString() : String(n.generatedAt),
        createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : String(n.createdAt),
        sourceTitle: src?.title,
        sourceType: src?.type,
      };
    });

    return jsonOk({ items, total });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`short-notes:${user.id}`, { limit: 20, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating short notes too quickly. Slow down a bit.");
    }
    await connectMongo();
    const { sourceId, topicCount, coverage, language } = await readJson(req, createShortNoteSchema);
    const sid = objectId(sourceId);

    const source = await Source.findOne({ _id: sid, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const allItems = await loadAllContext(sid, source.type);
    if (allItems.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    let coveredChunks = 0;
    let title = "";
    let overview = "";
    let provider = "";
    let model = "";
    const accumulatedTopics: Awaited<ReturnType<typeof generateShortNotes>>["data"]["topics"] = [];
    const seenTitles = new Set<string>();
    let lastHasMore = false;

    if (coverage === "all") {
      const MAX_BATCHES = 6;
      for (let batch = 0; batch < MAX_BATCHES && coveredChunks < allItems.length; batch++) {
        const remaining = allItems.slice(coveredChunks);
        const { selected } = selectContextChunks(remaining);
        if (selected.length === 0) break;

        const res = await generateShortNotes(
          { userId: user.id, sourceId: sid },
          {
            chunks: selected,
            topicCount: 20,
            existingTopics: accumulatedTopics.map((t) => t.title),
            language,
          }
        );

        if (batch === 0) {
          title = res.data.title;
          overview = res.data.overview;
          provider = res.provider;
          model = res.model;
        }

        const newTopics = res.data.topics.filter((t) => {
          const key = t.title.trim().toLowerCase();
          if (seenTitles.has(key)) return false;
          seenTitles.add(key);
          return true;
        });

        accumulatedTopics.push(...newTopics);
        coveredChunks += selected.length;
        lastHasMore = res.data.hasMore || coveredChunks < allItems.length;
        if (!res.data.hasMore && coveredChunks >= allItems.length) break;
        if (newTopics.length === 0) break;
      }
    } else {
      const { selected } = selectContextChunks(allItems);
      coveredChunks = selected.length;
      const res = await generateShortNotes(
        { userId: user.id, sourceId: sid },
        { chunks: selected, topicCount, existingTopics: [], language }
      );
      title = res.data.title;
      overview = res.data.overview;
      provider = res.provider;
      model = res.model;
      accumulatedTopics.push(...res.data.topics);
      lastHasMore = res.data.hasMore || coveredChunks < allItems.length || res.data.topics.length >= topicCount;
    }

    const doc = await ShortNote.create({
      userId: user.id,
      sourceId: source._id,
      title: title || `${source.title} — Short Notes`,
      overview,
      language,
      topics: accumulatedTopics,
      coveredChunks,
      totalChunks: allItems.length,
      hasMore: lastHasMore,
      provider,
      model,
      generatedAt: new Date(),
    });

    return jsonOk({ shortNote: doc.toJSON(), provider }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create short notes failed");
    return jsonError(err);
  }
}
