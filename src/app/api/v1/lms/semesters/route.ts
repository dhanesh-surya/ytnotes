import { connectMongo } from "@/lib/db";
import { Program } from "@/lib/db/models/lms/program";
import { Semester, computeSemesterRanges } from "@/lib/db/models/lms/semester";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-semesters-route");

const createSchema = z.object({
  programId: z.string().regex(/^[a-f\d]{24}$/i),
  number: z.number().int().min(1).max(24),
  name: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const body = await readJson(req, createSchema);

    const program = await Program.findOne({ _id: body.programId, institutionId: lms.institutionId });
    if (!program) throw AppError.notFound("Program not found");

    const totalSemesters = Math.max(1, Math.round(program.durationMonths / 6));
    const ranges = computeSemesterRanges(program.startDate, program.endDate, totalSemesters);
    const range = ranges[body.number - 1];
    if (!range) throw AppError.badRequest(`Semester ${body.number} is outside this program's duration (${totalSemesters} semesters)`);

    const existing = await Semester.findOne({ programId: program._id, number: body.number });
    if (existing) throw AppError.conflict("That semester already exists in this program");

    const semester = await Semester.create({
      institutionId: lms.institutionId,
      programId: program._id,
      number: body.number,
      name: body.name || `Semester ${body.number}`,
      startDate: range.startDate,
      endDate: range.endDate,
    });

    return jsonOk({
      semester: {
        id: String(semester._id),
        number: semester.number,
        name: semester.name,
        startDate: semester.startDate.toISOString(),
        endDate: semester.endDate.toISOString(),
      },
    }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create semester failed");
    return jsonError(err);
  }
}
