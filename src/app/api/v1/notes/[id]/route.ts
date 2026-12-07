import { connectMongo } from "@/lib/db";
import { Note } from "@/lib/db/models/note";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const note = await Note.findOne({ _id: id, userId: user.id }).lean();
    if (!note) throw AppError.notFound("Note not found");
    return jsonOk({ note });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await Note.findOneAndDelete({ _id: id, userId: user.id });
    if (!deleted) throw AppError.notFound("Note not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
