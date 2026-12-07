import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { TutorSession } from "@/lib/db/models/tutor-session";
import { requireUser } from "@/lib/auth/server";
import { answerWithCitations, getAIProvider } from "@/lib/ai";
import { toDocumentItems, toTranscriptItems } from "@/lib/ai/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { tutorMessageSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";
import { selectRelevantChunks, type AiContextItem } from "@/lib/ai/types";

const log = createLogger("tutor-messages-route");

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
    if (!rateLimit(`tutor-msg:${user.id}`, { limit: 20, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're asking too many questions. Take a breath and try again.");
    }
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const { question, mode, language } = await readJson(req, tutorMessageSchema);

    const session = await TutorSession.findOne({ _id: id, userId: user.id });
    if (!session) throw AppError.notFound("Tutor session not found");

    const source = await Source.findOne({ _id: session.sourceId, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const items = await loadContext(String(source._id), source.type);
    if (items.length === 0) throw AppError.badRequest("Source has no content to draw from");

    const activeMode = mode ?? session.mode ?? "explain";
    const activeLanguage = language ?? session.language ?? "en";
    if (mode && mode !== session.mode) session.mode = mode;
    if (language && language !== session.language) session.language = language;

    const relevantItems = selectRelevantChunks(items, question);
    const history = session.messages.slice(-8).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    const provider = getAIProvider();
    const result = await answerWithCitations(
      { userId: user.id, sourceId: String(source._id) },
      {
        question,
        chunks: relevantItems,
        history,
        language: activeLanguage,
        mode: activeMode,
        purpose: "tutor",
      }
    );

    const now = new Date();
    session.messages.push({ role: "user", content: question, citations: [], createdAt: now });
    session.messages.push({
      role: "assistant",
      content: result.answer,
      citations: result.citations,
      createdAt: new Date(),
    });
    await session.save();

    return jsonOk({ session: session.toJSON(), provider: provider.id });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "tutor message failed");
    return jsonError(err);
  }
}
