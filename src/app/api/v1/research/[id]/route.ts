import { connectMongo } from "@/lib/db";
import { ResearchProject } from "@/lib/db/models/research-project";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("research-project-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const project = await ResearchProject.findOne({ _id: id, userId: user.id });
    if (!project) throw AppError.notFound("Research project not found");
    return jsonOk({ project: project.toJSON() });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get research project failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await ResearchProject.deleteOne({ _id: id, userId: user.id });
    if (!deleted.deletedCount) throw AppError.notFound("Research project not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete research project failed");
    return jsonError(err);
  }
}
