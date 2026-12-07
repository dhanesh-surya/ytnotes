import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TutorSession } from "@/lib/db/models/tutor-session";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { createTutorSessionSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";

const log = createLogger("tutor-sessions-route");

export async function GET() {
  try {
    const user = await requireUser();
    await connectMongo();
    const raw = await TutorSession.find({ userId: user.id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean({ virtuals: false });
    // lean() skips the toJSON transform, so map _id -> id (and ObjectIds/dates
    // to strings) to match the ApiTutorSession DTO the client expects.
    const items = raw.map((s) => ({
      id: String(s._id),
      userId: s.userId,
      sourceId: String(s.sourceId),
      title: s.title,
      mode: s.mode ?? "explain",
      language: s.language ?? "en",
      messages: (s.messages ?? []).map((m) => ({
        role: m.role,
        content: m.content,
        citations: (m.citations ?? []).map((c) => ({ ref: c.ref, quote: c.quote })),
        createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt ?? ""),
      })),
      createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : String(s.createdAt ?? ""),
      updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : String(s.updatedAt ?? ""),
    }));
    return jsonOk({ items, total: items.length });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list tutor sessions failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`tutor:${user.id}`, { limit: 30, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're starting too many tutor chats. Slow down a bit.");
    }
    await connectMongo();
    const body = await readJson(req, createTutorSessionSchema);

    const source = await Source.findOne({ _id: body.sourceId, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    if (source.status !== "ready") throw AppError.badRequest("Source is not processed yet");

    const session = await TutorSession.create({
      userId: user.id,
      sourceId: source._id,
      title: body.title ?? source.title,
      mode: body.mode,
      language: body.language,
      messages: [],
    });

    return jsonOk({ session: session.toJSON() }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create tutor session failed");
    return jsonError(err);
  }
}
