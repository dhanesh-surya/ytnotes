import { connectMongo } from "@/lib/db";
import { LessonBookmark } from "@/lib/db/models/lesson-bookmark";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lesson-bookmark-delete-route");

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const deleted = await LessonBookmark.findOneAndDelete({ _id: id, userId: user.id });
    if (!deleted) throw AppError.notFound("Bookmark not found");

    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete lesson bookmark failed");
    return jsonError(err);
  }
}
