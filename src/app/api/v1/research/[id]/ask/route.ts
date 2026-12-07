import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { ResearchProject } from "@/lib/db/models/research-project";
import { requireUser } from "@/lib/auth/server";
import { answerWithCitations, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { researchAskSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem } from "@/lib/ai/types";

const log = createLogger("research-ask-route");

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
    if (!rateLimit(`research-ask:${user.id}`, { limit: 20, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're asking too many research questions. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const { question } = await readJson(req, researchAskSchema);

    const project = await ResearchProject.findOne({ _id: id, userId: user.id });
    if (!project) throw AppError.notFound("Research project not found");

    const sources = await Source.find({ _id: { $in: project.sourceIds }, userId: user.id });
    if (sources.length === 0) throw AppError.badRequest("This project has no sources");

    // Tag each chunk's ref with its source title so citations are attributable
    // across the whole workspace.
    const items: AiContextItem[] = [];
    for (const source of sources) {
      const ctxItems = await loadContext(String(source._id), source.type);
      for (const c of ctxItems) {
        items.push({ text: c.text, ref: `${source.title} — ${c.ref}` });
      }
    }
    if (items.length === 0) throw AppError.badRequest("Selected sources have no content to draw from");

    const provider = getAIProvider();
    const result = await answerWithCitations(
      { userId: user.id },
      { question, chunks: items, purpose: "research" }
    );

    project.findings.push({
      question,
      answer: result.answer,
      citations: result.citations,
      createdAt: new Date(),
    });
    await project.save();

    return jsonOk({ project: project.toJSON(), provider: provider.id });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "research ask failed");
    return jsonError(err);
  }
}
