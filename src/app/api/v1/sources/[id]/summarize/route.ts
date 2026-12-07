import { connectMongo } from "@/lib/db";
import { Source, type SummaryStyleKey } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { summarize, extractConcepts, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { summarizeSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem } from "@/lib/ai/types";

const log = createLogger("summarize-route");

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
    if (!rateLimit(`summarize:${user.id}`, { limit: 30, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating summaries too quickly. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, summarizeSchema);
    const style = body.style as SummaryStyleKey;

    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(id, source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const provider = getAIProvider();
    const [summary, concepts] = await Promise.all([
      summarize({ userId: user.id, sourceId: id }, items, style),
      source.concepts && source.concepts.length > 0
        ? Promise.resolve(null)
        : extractConcepts({ userId: user.id, sourceId: id }, items),
    ]);

    await Source.updateOne(
      { _id: source._id },
      {
        $set: {
          [`summaries.${style}`]: {
            text: summary.summary,
            keyPoints: summary.keyPoints,
            provider: provider.id,
            model: provider.model,
            generatedAt: new Date(),
          },
          ...(concepts ? { concepts } : {}),
        },
      }
    );

    return jsonOk({ style, summary, concepts: concepts ?? source.concepts ?? [], provider: provider.id });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "summarize failed");
    return jsonError(err);
  }
}
