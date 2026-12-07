import { connectMongo } from "@/lib/db";
import { Program } from "@/lib/db/models/lms/program";
import { StudentProfile } from "@/lib/db/models/lms/student-profile";
import { Enrollment } from "@/lib/db/models/lms/enrollment";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { enrollmentSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-enrollments-route");

export async function GET(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const { searchParams } = new URL(req.url);
    const programId = searchParams.get("programId");
    const filter: Record<string, unknown> = { institutionId: lms.institutionId };
    if (programId) filter.programId = programId;
    if (lms.role === "student") {
      const profile = await StudentProfile.findOne({ userId: lms.userId, institutionId: lms.institutionId });
      if (profile) filter.studentId = profile._id;
    }
    const enrollments = await Enrollment.find(filter).sort({ enrolledAt: -1 }).lean({ virtuals: false });
    return jsonOk({ items: enrollments.map((e) => ({ ...e, id: String(e._id), programId: String(e.programId), studentId: String(e.studentId) })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list enrollments failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const body = await readJson(req, enrollmentSchema);

    const program = await Program.findOne({ _id: body.programId, institutionId: lms.institutionId });
    if (!program) throw AppError.notFound("Program not found");

    const student = await StudentProfile.findOne({ _id: body.studentId, institutionId: lms.institutionId });
    if (!student) throw AppError.notFound("Student not found");

    const existing = await Enrollment.findOne({ programId: program._id, studentId: student._id });
    if (existing) throw AppError.conflict("Student already enrolled in this program");

    const enrollment = await Enrollment.create({
      institutionId: lms.institutionId,
      programId: program._id,
      studentId: student._id,
      enrolledBy: lms.userId,
    });

    return jsonOk({ enrollment: { id: String(enrollment._id), status: enrollment.status } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create enrollment failed");
    return jsonError(err);
  }
}
