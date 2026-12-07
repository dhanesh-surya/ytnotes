import { connectMongo } from "@/lib/db";
import { ShortNote } from "@/lib/db/models/short-note";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const doc = await ShortNote.findOne({ _id: id, userId: user.id }).lean();
    if (!doc) throw AppError.notFound("Short notes not found");

    const source = await Source.findOne({ _id: doc.sourceId }).select("title type").lean();

    return jsonOk({
      shortNote: {
        id: String(doc._id),
        userId: doc.userId,
        sourceId: String(doc.sourceId),
        title: doc.title,
        overview: doc.overview,
        language: doc.language,
        topics: doc.topics ?? [],
        coveredChunks: doc.coveredChunks ?? 0,
        totalChunks: doc.totalChunks ?? 0,
        hasMore: Boolean(doc.hasMore),
        provider: doc.provider,
        model: doc.model,
        generatedAt: doc.generatedAt instanceof Date ? doc.generatedAt.toISOString() : String(doc.generatedAt),
        createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
        sourceTitle: source?.title,
        sourceType: source?.type,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await ShortNote.findOneAndDelete({ _id: id, userId: user.id });
    if (!deleted) throw AppError.notFound("Short notes not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
