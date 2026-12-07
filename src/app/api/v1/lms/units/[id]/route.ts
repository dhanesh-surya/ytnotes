import { connectMongo } from "@/lib/db";
import { Unit } from "@/lib/db/models/lms/unit";
import { Resource } from "@/lib/db/models/lms/resource";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-unit-route");

const updateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  order: z.number().int().min(0).max(999).optional(),
});

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const unit = await Unit.findOne({ _id: id, institutionId: lms.institutionId }).lean({ virtuals: false });
    if (!unit) throw AppError.notFound("Unit not found");
    const resources = await Resource.find({ unitId: unit._id }).sort({ order: 1 }).lean({ virtuals: false });
    return jsonOk({
      unit: { ...unit, id: String(unit._id) },
      resources: resources.map((r) => ({ ...r, id: String(r._id) })),
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get unit failed");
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
    if (body.title !== undefined) update.title = body.title;
    if (body.description !== undefined) update.description = body.description;
    if (body.order !== undefined) update.order = body.order;
    const unit = await Unit.findOneAndUpdate(
      { _id: id, institutionId: lms.institutionId },
      { $set: update },
      { new: true }
    );
    if (!unit) throw AppError.notFound("Unit not found");
    return jsonOk({ unit: { id: String(unit._id), title: unit.title, order: unit.order } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update unit failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const unit = await Unit.findOneAndDelete({ _id: id, institutionId: lms.institutionId });
    if (!unit) throw AppError.notFound("Unit not found");
    await Resource.deleteMany({ unitId: unit._id });
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete unit failed");
    return jsonError(err);
  }
}
