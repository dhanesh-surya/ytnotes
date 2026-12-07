import { connectMongo } from "@/lib/db";
import { TutorCourse } from "@/lib/db/models/lms/tutor-course";
import { TutorSource } from "@/lib/db/models/lms/tutor-source";
import { Source } from "@/lib/db/models/source";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutor-course-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const course = await TutorCourse.findOne({ _id: id, institutionId: lms.institutionId }).lean({ virtuals: false });
    if (!course) throw AppError.notFound("Course not found");
    const sources = await TutorSource.find({ courseId: course._id }).sort({ createdAt: 1 }).lean({ virtuals: false });

    const syncedSources = await Promise.all(sources.map(async (s) => {
      const source = await Source.findOne({ _id: s.sourceId });
      if (!source) return { ...s, id: String(s._id), sourceId: String(s.sourceId) };
      const status = source.status === "ready" ? "ready" : source.status === "failed" ? "failed" : source.status === "processing" ? "processing" : "queued";
      if (status !== s.status) {
        await TutorSource.updateOne({ _id: s._id }, { $set: { status, error: source.processing?.error } });
        return { ...s, status, id: String(s._id), sourceId: String(s.sourceId) };
      }
      return { ...s, id: String(s._id), sourceId: String(s.sourceId) };
    }));

    return jsonOk({
      course: { ...course, id: String(course._id), tutorId: String(course.tutorId) },
      sources: syncedSources,
    });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get tutor course failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const course = await TutorCourse.findOneAndDelete({ _id: id, institutionId: lms.institutionId });
    if (!course) throw AppError.notFound("Course not found");
    await TutorSource.deleteMany({ courseId: course._id });
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete tutor course failed");
    return jsonError(err);
  }
}
