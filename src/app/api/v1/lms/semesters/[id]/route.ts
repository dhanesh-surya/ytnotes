import { connectMongo } from "@/lib/db";
import { Semester } from "@/lib/db/models/lms/semester";
import { Subject } from "@/lib/db/models/lms/subject";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-semester-route");

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const semester = await Semester.findOne({ _id: id, institutionId: lms.institutionId });
    if (!semester) throw AppError.notFound("Semester not found");
    await Promise.all([Subject.deleteMany({ semesterId: id }), Semester.deleteOne({ _id: id })]);
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete semester failed");
    return jsonError(err);
  }
}
