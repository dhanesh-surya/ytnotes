import { connectMongo } from "@/lib/db";
import { StudentProfile } from "@/lib/db/models/lms/student-profile";
import { Membership } from "@/lib/db/models/lms/membership";
import { requireLms } from "@/lib/lms/context";
import { getAuth } from "@/lib/auth/server";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { studentSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-students-route");

export async function GET() {
  try {
    const ctx = await requireLms(["admin"]);
    await connectMongo();
    const items = await StudentProfile.find({ institutionId: ctx.institutionId }).sort({ name: 1 }).lean();
    return jsonOk({
      items: items.map((s) => ({
        id: String(s._id),
        name: s.name,
        email: s.email,
        degreeLevel: s.degreeLevel,
        semester: s.semester,
        cgpa: s.cgpa,
        attendance: s.attendance,
        status: s.status,
        hasLogin: !!s.userId,
      })),
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list students failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireLms(["admin"]);
    await connectMongo();
    const body = await readJson(req, studentSchema);
    const existing = await StudentProfile.findOne({ institutionId: ctx.institutionId, email: body.email.toLowerCase() });
    if (existing) throw AppError.conflict("A student with that email already exists");

    let userId: string | undefined;

    if (body.password) {
      const auth = await getAuth();
      const result = await auth.api.createUser({
        body: {
          email: body.email.toLowerCase(),
          name: body.name,
          password: body.password,
          role: "user",
        },
      });
      userId = result.user.id;

      await Membership.create({
        userId,
        institutionId: ctx.institutionId,
        role: "student",
        status: "active",
      });
    }

    const student = await StudentProfile.create({
      institutionId: ctx.institutionId,
      userId,
      name: body.name,
      email: body.email.toLowerCase(),
      departmentId: body.departmentId,
      degreeLevel: body.degreeLevel,
      semester: body.semester,
      status: body.password ? "active" : "invited",
    });

    return jsonOk({
      student: { id: String(student._id), name: student.name, email: student.email, status: student.status },
      credentials: body.password ? { email: body.email.toLowerCase(), password: body.password } : null,
    }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create student failed");
    return jsonError(err);
  }
}
