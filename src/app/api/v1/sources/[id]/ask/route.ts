import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { answerQuestion, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { askSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem } from "@/lib/ai/types";

const log = createLogger("ask-route");

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const rl = rateLimit(`ask:${user.id}`, { limit: 20, windowMs: 60_000 });
    if (!rl.ok) throw AppError.tooMany("You're asking too many questions. Take a breath and try again.");
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const { question, history } = await readJson(req, askSchema);

    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    let items: AiContextItem[];
    if (source.type === "youtube") {
      const chunks = await TranscriptChunk.find({ sourceId: id }).sort({ chunkIndex: 1 }).lean();
      items = toTranscriptItems(chunks as never);
    } else {
      const chunks = await DocumentChunk.find({ sourceId: id }).sort({ chunkIndex: 1 }).lean();
      items = toDocumentItems(chunks as never);
    }
    if (items.length === 0) throw AppError.badRequest("Source has no content to draw from");

    const provider = getAIProvider();
    const answer = await answerQuestion({ userId: user.id, sourceId: id }, question, items, history);
    return jsonOk({ answer, provider: provider.id, model: provider.model });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "ask failed");
    return jsonError(err);
  }
}
