import { connectMongo } from "@/lib/db";
import { SavedQuestion } from "@/lib/db/models/saved-question";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("saved-question-delete-route");

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);

    const deleted = await SavedQuestion.findOneAndDelete({ _id: id, userId: user.id });
    if (!deleted) throw AppError.notFound("Saved question not found");

    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete saved question failed");
    return jsonError(err);
  }
}
