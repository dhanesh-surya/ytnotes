import { connectMongo } from "@/lib/db";
import { Unit } from "@/lib/db/models/lms/unit";
import { Resource } from "@/lib/db/models/lms/resource";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-resource-route");

const updateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  type: z.enum(["file", "url", "video", "audio", "text"]).optional(),
  url: z.string().trim().max(2000).optional(),
  content: z.string().max(100_000).optional(),
  fileName: z.string().trim().max(255).optional(),
  fileSize: z.number().int().min(0).optional(),
  mimeType: z.string().trim().max(100).optional(),
  duration: z.number().min(0).optional(),
  order: z.number().int().min(0).max(999).optional(),
});

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const resource = await Resource.findOne({ _id: id, institutionId: lms.institutionId }).lean({ virtuals: false });
    if (!resource) throw AppError.notFound("Resource not found");
    return jsonOk({ resource: { ...resource, id: String(resource._id) } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get resource failed");
    return jsonError(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, updateSchema);
    const update: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body)) {
      if (v !== undefined) update[k] = v;
    }
    const resource = await Resource.findOneAndUpdate(
      { _id: id, institutionId: lms.institutionId },
      { $set: update },
      { new: true }
    );
    if (!resource) throw AppError.notFound("Resource not found");
    return jsonOk({ resource: { id: String(resource._id), title: resource.title, type: resource.type } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update resource failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const resource = await Resource.findOneAndDelete({ _id: id, institutionId: lms.institutionId });
    if (!resource) throw AppError.notFound("Resource not found");
    await Unit.updateOne({ _id: resource.unitId }, { $inc: { resourceCount: -1 } });
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete resource failed");
    return jsonError(err);
  }
}
