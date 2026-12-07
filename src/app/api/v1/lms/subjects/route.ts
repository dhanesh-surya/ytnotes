import { connectMongo } from "@/lib/db";
import { Semester } from "@/lib/db/models/lms/semester";
import { Subject, generateSubjectCode } from "@/lib/db/models/lms/subject";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { subjectSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-subjects-route");

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const body = await readJson(req, subjectSchema);

    const semester = await Semester.findOne({ _id: body.semesterId, institutionId: lms.institutionId });
    if (!semester) throw AppError.notFound("Semester not found");

    const code = body.code?.trim() || generateSubjectCode(body.name, semester.number);
    const existing = await Subject.findOne({ semesterId: semester._id, code });
    if (existing) throw AppError.conflict("A subject with that code already exists in this semester");

    const subject = await Subject.create({
      institutionId: lms.institutionId,
      programId: semester.programId,
      semesterId: semester._id,
      departmentId: body.departmentId,
      name: body.name,
      code,
      type: body.type,
      tutorId: body.tutorId,
    });

    return jsonOk({ subject: { id: String(subject._id), name: subject.name, code: subject.code, type: subject.type, tutorId: subject.tutorId ? String(subject.tutorId) : null } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create subject failed");
    return jsonError(err);
  }
}
