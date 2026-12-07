import { connectMongo } from "@/lib/db";
import { Course } from "@/lib/db/models/course";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("course-detail-route");

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const course = await Course.findOne({ _id: id, userId: user.id }).lean({ virtuals: false });
    if (!course) throw AppError.notFound("Course not found");

    return jsonOk(course);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "get course failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const course = await Course.findOneAndDelete({ _id: id, userId: user.id });
    if (!course) throw AppError.notFound("Course not found");

    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete course failed");
    return jsonError(err);
  }
}
