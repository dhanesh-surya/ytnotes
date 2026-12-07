import { connectMongo } from "@/lib/db";
import { Department } from "@/lib/db/models/lms/department";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { departmentSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-departments-route");

export async function GET() {
  try {
    const ctx = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const items = await Department.find({ institutionId: ctx.institutionId }).sort({ name: 1 }).lean();
    return jsonOk({ items: items.map((d) => ({ id: String(d._id), name: d.name, code: d.code, description: d.description })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list departments failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireLms(["admin"]);
    await connectMongo();
    const body = await readJson(req, departmentSchema);
    const existing = await Department.findOne({ institutionId: ctx.institutionId, name: body.name });
    if (existing) throw AppError.conflict("A department with that name already exists");
    const dept = await Department.create({ institutionId: ctx.institutionId, ...body });
    return jsonOk({ department: { id: String(dept._id), name: dept.name, code: dept.code, description: dept.description } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create department failed");
    return jsonError(err);
  }
}
