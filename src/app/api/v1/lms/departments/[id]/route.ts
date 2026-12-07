import { connectMongo } from "@/lib/db";
import { Department } from "@/lib/db/models/lms/department";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { departmentSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-department-route");

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, departmentSchema);
    const dept = await Department.findOneAndUpdate(
      { _id: id, institutionId: lms.institutionId },
      { $set: body },
      { new: true }
    );
    if (!dept) throw AppError.notFound("Department not found");
    return jsonOk({ department: { id: String(dept._id), name: dept.name, code: dept.code, description: dept.description } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update department failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await Department.deleteOne({ _id: id, institutionId: lms.institutionId });
    if (!deleted.deletedCount) throw AppError.notFound("Department not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete department failed");
    return jsonError(err);
  }
}
