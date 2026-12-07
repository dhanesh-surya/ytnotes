import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { chunksQuerySchema } from "@/lib/api/schemas";
import { AppError } from "@/lib/errors";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const source = await Source.findOne({ _id: id, userId: user.id }).select("type _id");
    if (!source) throw AppError.notFound("Source not found");

    const { searchParams } = new URL(req.url);
    const query = chunksQuerySchema.parse(Object.fromEntries(searchParams));

    let items: Record<string, unknown>[];
    let total: number;
    if (source.type === "youtube") {
      const docs = await TranscriptChunk.find({ sourceId: id })
        .sort({ chunkIndex: 1 })
        .skip(query.offset)
        .limit(query.limit)
        .lean();
      items = docs.map((c) => ({
        id: String(c._id),
        chunkIndex: c.chunkIndex,
        text: c.text,
        startTime: c.startTime,
        endTime: c.endTime,
      }));
      total = await TranscriptChunk.countDocuments({ sourceId: id });
    } else {
      const docs = await DocumentChunk.find({ sourceId: id })
        .sort({ chunkIndex: 1 })
        .skip(query.offset)
        .limit(query.limit)
        .lean();
      items = docs.map((c) => ({
        id: String(c._id),
        chunkIndex: c.chunkIndex,
        text: c.text,
        pageStart: c.pageStart,
        pageEnd: c.pageEnd,
      }));
      total = await DocumentChunk.countDocuments({ sourceId: id });
    }

    return jsonOk({ kind: source.type, items, total });
  } catch (err) {
    return jsonError(err);
  }
}
