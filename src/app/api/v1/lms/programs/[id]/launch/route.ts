import { connectMongo } from "@/lib/db";
import { Program } from "@/lib/db/models/lms/program";
import { Semester } from "@/lib/db/models/lms/semester";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-program-launch-route");

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const program = await Program.findOne({ _id: id, institutionId: lms.institutionId });
    if (!program) throw AppError.notFound("Program not found");

    const semesters = await Semester.countDocuments({ programId: id });
    if (semesters === 0) throw AppError.badRequest("Add at least one semester before launching");

    program.status = "active";
    await program.save();
    return jsonOk({ program: { id: String(program._id), status: program.status } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "launch program failed");
    return jsonError(err);
  }
}
