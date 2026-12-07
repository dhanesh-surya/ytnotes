import { connectMongo } from "@/lib/db";
import { TutorProfile } from "@/lib/db/models/lms/tutor-profile";
import { Membership } from "@/lib/db/models/lms/membership";
import { Subject } from "@/lib/db/models/lms/subject";
import { requireLms } from "@/lib/lms/context";
import { getAuth } from "@/lib/auth/server";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { tutorSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutors-route");

export async function GET() {
  try {
    const ctx = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const items = await TutorProfile.find({ institutionId: ctx.institutionId }).sort({ name: 1 }).lean();
    const counts = await Subject.aggregate<{ _id: unknown; count: number }>([
      { $match: { institutionId: ctx.institutionId, tutorId: { $ne: null } } },
      { $group: { _id: "$tutorId", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    return jsonOk({
      items: items.map((t) => ({
        id: String(t._id),
        name: t.name,
        email: t.email,
        employeeId: t.employeeId,
        faculty: t.faculty,
        subjectCount: countMap.get(String(t._id)) ?? 0,
        hasLogin: !!t.userId,
      })),
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list tutors failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireLms(["admin"]);
    await connectMongo();
    const body = await readJson(req, tutorSchema);
    const existing = await TutorProfile.findOne({ institutionId: ctx.institutionId, email: body.email.toLowerCase() });
    if (existing) throw AppError.conflict("A tutor with that email already exists");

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
        role: "tutor",
        status: "active",
      });
    }

    const tutor = await TutorProfile.create({
      institutionId: ctx.institutionId,
      userId,
      name: body.name,
      email: body.email.toLowerCase(),
      departmentId: body.departmentId,
      employeeId: body.employeeId,
      faculty: body.faculty,
    });

    return jsonOk({
      tutor: { id: String(tutor._id), name: tutor.name, email: tutor.email },
      credentials: body.password ? { email: body.email.toLowerCase(), password: body.password } : null,
    }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create tutor failed");
    return jsonError(err);
  }
}
