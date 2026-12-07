import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { ResearchProject } from "@/lib/db/models/research-project";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { createResearchSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { createLogger } from "@/lib/logger";

const log = createLogger("research-route");

export async function GET() {
  try {
    const user = await requireUser();
    await connectMongo();
    const raw = await ResearchProject.find({ userId: user.id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean({ virtuals: false });
    // lean() skips the toJSON transform, so map _id -> id to match the
    // ApiResearchProject DTO the client expects.
    const items = raw.map((p) => ({
      id: String(p._id),
      userId: p.userId,
      title: p.title,
      sourceIds: (p.sourceIds ?? []).map(String),
      findings: (p.findings ?? []).map((f) => ({
        question: f.question,
        answer: f.answer,
        citations: (f.citations ?? []).map((c) => ({ ref: c.ref, quote: c.quote })),
        createdAt: f.createdAt instanceof Date ? f.createdAt.toISOString() : String(f.createdAt ?? ""),
      })),
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt ?? ""),
      updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : String(p.updatedAt ?? ""),
    }));
    return jsonOk({ items, total: items.length });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list research projects failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`research:${user.id}`, { limit: 15, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("You're creating research projects too quickly. Slow down a bit.");
    }
    await connectMongo();
    const body = await readJson(req, createResearchSchema);

    const sources = await Source.find({ _id: { $in: body.sourceIds }, userId: user.id });
    if (sources.length !== new Set(body.sourceIds).size) {
      throw AppError.badRequest("One or more sources were not found");
    }
    if (sources.some((s) => s.status !== "ready")) {
      throw AppError.badRequest("All sources must be processed before research");
    }

    const project = await ResearchProject.create({
      userId: user.id,
      title: body.title,
      sourceIds: sources.map((s) => s._id),
      findings: [],
    });

    return jsonOk({ project: project.toJSON() }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create research project failed");
    return jsonError(err);
  }
}
