import { connectMongo } from "@/lib/db";
import { TutorCourse } from "@/lib/db/models/lms/tutor-course";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { tutorCourseSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutor-courses-route");

export async function GET() {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const courses = await TutorCourse.find({ institutionId: lms.institutionId }).sort({ createdAt: -1 }).lean({ virtuals: false });
    return jsonOk({ items: courses.map((c) => ({ ...c, id: String(c._id), tutorId: String(c.tutorId) })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list tutor courses failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const body = await readJson(req, tutorCourseSchema);

    const course = await TutorCourse.create({
      institutionId: lms.institutionId,
      tutorId: lms.userId,
      title: body.title,
      description: body.description,
    });

    return jsonOk({ course: { id: String(course._id), title: course.title, status: course.status } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create tutor course failed");
    return jsonError(err);
  }
}
