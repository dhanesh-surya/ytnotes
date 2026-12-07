import { connectMongo } from "@/lib/db";
import { Program, computeEndDate } from "@/lib/db/models/lms/program";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { programSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-programs-route");

export async function GET() {
  try {
    const ctx = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const items = await Program.find({ institutionId: ctx.institutionId }).sort({ createdAt: -1 }).lean();
    return jsonOk({
      items: items.map((p) => ({
        id: String(p._id),
        degree: p.degree,
        name: p.name,
        termType: p.termType,
        durationMonths: p.durationMonths,
        startDate: p.startDate.toISOString(),
        endDate: p.endDate.toISOString(),
        status: p.status,
        tutorCount: p.tutorIds?.length ?? 0,
      })),
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list programs failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireLms(["admin"]);
    await connectMongo();
    const body = await readJson(req, programSchema);
    const startDate = new Date(body.startDate);
    if (Number.isNaN(startDate.getTime())) throw AppError.badRequest("Invalid start date");
    const endDate = computeEndDate(startDate, body.durationMonths);

    const program = await Program.create({
      institutionId: ctx.institutionId,
      departmentId: body.departmentId,
      degree: body.degree,
      name: body.name,
      termType: body.termType,
      durationMonths: body.durationMonths,
      startDate,
      endDate,
      tutorIds: body.tutorIds,
      status: "draft",
    });

    return jsonOk({ program: { id: String(program._id), name: program.name, status: program.status } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create program failed");
    return jsonError(err);
  }
}
