import { connectMongo } from "@/lib/db";
import { TutorSession } from "@/lib/db/models/tutor-session";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { updateTutorSessionSchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("tutor-session-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const session = await TutorSession.findOne({ _id: id, userId: user.id });
    if (!session) throw AppError.notFound("Tutor session not found");
    return jsonOk({ session: session.toJSON() });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get tutor session failed");
    return jsonError(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, updateTutorSessionSchema);

    const session = await TutorSession.findOne({ _id: id, userId: user.id });
    if (!session) throw AppError.notFound("Tutor session not found");

    if (body.title !== undefined) session.title = body.title;
    if (body.mode !== undefined) session.mode = body.mode;
    if (body.language !== undefined) session.language = body.language;
    if (body.clearMessages) session.messages = [];

    await session.save();
    return jsonOk({ session: session.toJSON() });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update tutor session failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await TutorSession.deleteOne({ _id: id, userId: user.id });
    if (!deleted.deletedCount) throw AppError.notFound("Tutor session not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete tutor session failed");
    return jsonError(err);
  }
}
