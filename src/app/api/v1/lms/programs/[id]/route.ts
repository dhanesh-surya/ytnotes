import { connectMongo } from "@/lib/db";
import { Program } from "@/lib/db/models/lms/program";
import { Semester } from "@/lib/db/models/lms/semester";
import { Subject } from "@/lib/db/models/lms/subject";
import { TutorProfile } from "@/lib/db/models/lms/tutor-profile";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-program-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const program = await Program.findOne({ _id: id, institutionId: lms.institutionId }).lean();
    if (!program) throw AppError.notFound("Program not found");

    const [semesters, subjects, tutors] = await Promise.all([
      Semester.find({ programId: id }).sort({ number: 1 }).lean(),
      Subject.find({ programId: id }).sort({ createdAt: 1 }).lean(),
      TutorProfile.find({ _id: { $in: program.tutorIds ?? [] } }).lean(),
    ]);

    return jsonOk({
      program: {
        id: String(program._id),
        degree: program.degree,
        name: program.name,
        termType: program.termType,
        durationMonths: program.durationMonths,
        startDate: program.startDate.toISOString(),
        endDate: program.endDate.toISOString(),
        status: program.status,
        tutors: tutors.map((t) => ({ id: String(t._id), name: t.name })),
        semesters: semesters.map((s) => ({
          id: String(s._id),
          number: s.number,
          name: s.name,
          startDate: s.startDate.toISOString(),
          endDate: s.endDate.toISOString(),
          subjects: subjects
            .filter((sub) => String(sub.semesterId) === String(s._id))
            .map((sub) => ({ id: String(sub._id), name: sub.name, code: sub.code, type: sub.type, tutorId: sub.tutorId ? String(sub.tutorId) : null })),
        })),
      },
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get program failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const program = await Program.findOne({ _id: id, institutionId: lms.institutionId });
    if (!program) throw AppError.notFound("Program not found");
    if (program.status === "active") throw AppError.badRequest("Archive the program before deleting");
    await Promise.all([
      Semester.deleteMany({ programId: id }),
      Subject.deleteMany({ programId: id }),
      Program.deleteOne({ _id: id }),
    ]);
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete program failed");
    return jsonError(err);
  }
}
