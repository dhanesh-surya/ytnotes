import { connectMongo } from "@/lib/db";
import { Subject } from "@/lib/db/models/lms/subject";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-subject-route");

const updateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  type: z.enum(["theory", "lab", "project"]).optional(),
  tutorId: z.union([z.string().regex(/^[a-f\d]{24}$/i), z.null()]).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, updateSchema);
    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.type !== undefined) update.type = body.type;
    if (body.tutorId !== undefined) update.tutorId = body.tutorId;

    const subject = await Subject.findOneAndUpdate(
      { _id: id, institutionId: lms.institutionId },
      { $set: update },
      { new: true }
    );
    if (!subject) throw AppError.notFound("Subject not found");
    return jsonOk({ subject: { id: String(subject._id), name: subject.name, code: subject.code, type: subject.type, tutorId: subject.tutorId ? String(subject.tutorId) : null } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update subject failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await Subject.deleteOne({ _id: id, institutionId: lms.institutionId });
    if (!deleted.deletedCount) throw AppError.notFound("Subject not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete subject failed");
    return jsonError(err);
  }
}
