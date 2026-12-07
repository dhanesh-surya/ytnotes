import { connectMongo } from "@/lib/db";
import { StudentProfile } from "@/lib/db/models/lms/student-profile";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { studentSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-student-route");

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, studentSchema);
    const student = await StudentProfile.findOneAndUpdate(
      { _id: id, institutionId: lms.institutionId },
      { $set: body },
      { new: true }
    );
    if (!student) throw AppError.notFound("Student not found");
    return jsonOk({ student: { id: String(student._id), name: student.name, email: student.email, status: student.status } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update student failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await StudentProfile.deleteOne({ _id: id, institutionId: lms.institutionId });
    if (!deleted.deletedCount) throw AppError.notFound("Student not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete student failed");
    return jsonError(err);
  }
}
