import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { UploadStash } from "@/lib/db/models/upload-stash";
import { requireUser } from "@/lib/auth/server";
import { jsonOk, jsonError, objectId } from "@/lib/api";
import { AppError } from "@/lib/errors";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    const json = source.toJSON() as unknown as Record<string, unknown>;
    // Don't ship the (potentially large) pasted transcript to the client; the
    // chunks are the processed form. transcriptSource tells the UI how to render.
    delete json.manualTranscript;
    return jsonOk({ source: json });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const source = await Source.findOne({ _id: id, userId: user.id });
    if (!source) throw AppError.notFound("Source not found");
    await Promise.all([
      TranscriptChunk.deleteMany({ sourceId: source._id }),
      DocumentChunk.deleteMany({ sourceId: source._id }),
      UploadStash.deleteOne({ sourceId: source._id }),
      Source.deleteOne({ _id: source._id }),
    ]);
    return jsonOk({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
