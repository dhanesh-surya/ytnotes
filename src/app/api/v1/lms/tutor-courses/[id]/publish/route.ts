import { connectMongo } from "@/lib/db";
import { TutorCourse } from "@/lib/db/models/lms/tutor-course";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutor-course-publish");

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const course = await TutorCourse.findOne({ _id: id, institutionId: lms.institutionId });
    if (!course) throw AppError.notFound("Course not found");
    if (course.status !== "ready") throw AppError.badRequest("Course must be generated before publishing");
    if (course.unitCount === 0) throw AppError.badRequest("Course has no units to publish");

    await TutorCourse.updateOne({ _id: course._id }, { $set: { status: "published" } });

    return jsonOk({ course: { id: String(course._id), status: "published" } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "publish course failed");
    return jsonError(err);
  }
}
