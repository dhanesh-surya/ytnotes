import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { Note } from "@/lib/db/models/note";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { generateNotes, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { notesSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import type { AiContextItem, NoteStyle, ContentLanguage } from "@/lib/ai/types";

const log = createLogger("notes-route");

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
    if (!rateLimit(`notes:${user.id}`, { limit: 15, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're generating notes too quickly. Slow down a bit.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, notesSchema);
    const style = body.style as NoteStyle;
    const language = body.language as ContentLanguage;

    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(id, source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no extractable chunks");

    const provider = getAIProvider();
    const result = await generateNotes({ userId: user.id, sourceId: id }, items, style, language);

    const note = await Note.create({
      userId: user.id,
      sourceId: source._id,
      style,
      title: result.title,
      sections: result.sections,
      generatedAt: new Date(),
    });

    return jsonOk({
      note: note.toJSON(),
      provider: provider.id,
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "generate notes failed");
    return jsonError(err);
  }
}
