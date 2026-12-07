import { connectMongo } from "@/lib/db";
import { Enrollment } from "@/lib/db/models/lms/enrollment";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-enrollment-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const enrollment = await Enrollment.findOne({ _id: id, institutionId: lms.institutionId }).lean({ virtuals: false });
    if (!enrollment) throw AppError.notFound("Enrollment not found");
    return jsonOk({ enrollment: { ...enrollment, id: String(enrollment._id), programId: String(enrollment.programId), studentId: String(enrollment.studentId) } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get enrollment failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await Enrollment.deleteOne({ _id: id, institutionId: lms.institutionId });
    if (!deleted.deletedCount) throw AppError.notFound("Enrollment not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete enrollment failed");
    return jsonError(err);
  }
}
