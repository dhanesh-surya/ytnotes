import { createHash, randomUUID } from "node:crypto";
import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { UploadStash } from "@/lib/db/models/upload-stash";
import { requireUser } from "@/lib/auth/server";
import { getIngestQueue } from "@/lib/queue";
import { jsonOk, jsonError } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { kindFromFilename, validateBuffer, UPLOAD_LIMITS } from "@/lib/documents/extract";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["pdf", "docx", "txt"]);

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!rateLimit(`upload:${user.id}`, { limit: 10, windowMs: 60_000 }).ok) {
      throw AppError.tooMany("Upload quota reached. Try again in a minute.");
    }
    await connectMongo();

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw AppError.badRequest("Expected multipart/form-data with a `file` field");
    }
    const file = form.get("file");
    if (!(file instanceof File)) throw AppError.badRequest("Missing `file` field");

    const name = file.name || "document";
    const kind = kindFromFilename(name);
    if (!kind || !ALLOWED.has(kind)) {
      throw AppError.badRequest("Unsupported file type. Allowed: .pdf, .docx, .txt");
    }
    if (file.size > UPLOAD_LIMITS.maxBytes) {
      throw AppError.badRequest(`File exceeds the ${Math.round(UPLOAD_LIMITS.maxBytes / 1e6)} MB limit`);
    }

    const buf = Buffer.from(await file.arrayBuffer());
    try {
      validateBuffer(kind, buf);
    } catch (err) {
      throw AppError.badRequest(err instanceof Error ? err.message : "Invalid file content");
    }

    const contentHash = createHash("sha256").update(buf).digest("hex");
    const existing = await Source.findOne({ userId: user.id, contentHash });
    if (existing && existing.status !== "failed") {
      return jsonOk({ duplicate: true, sourceId: String(existing._id), message: "You already uploaded this file" });
    }

    const sourceId = existing ? String(existing._id) : "";

    // Reuse failed record if present, else create a new one.
    const source =
      existing ??
      (await Source.create({
        userId: user.id,
        type: kind,
        title: name.replace(/\.[^.]+$/, "") || name,
        // Placeholder until chunks are computed; documents have no public URL.
        url: `blnk://documents/${randomUUID()}`,
        contentHash,
        metadata: { fileName: name, mimeType: file.type || `application/${kind}`, sizeBytes: file.size },
        status: "queued",
        processing: { state: "queued", progress: 0, queuedAt: new Date() },
      }));

    if (existing) {
      await Source.updateOne(
        { _id: source._id },
        { $set: { status: "queued", "processing.state": "queued", "processing.error": null, "processing.queuedAt": new Date(), "metadata.sizeBytes": file.size } }
      );
    }

    await UploadStash.updateOne(
      { sourceId: source._id },
      { $set: { sourceId: source._id, data: buf, expiresAt: new Date(Date.now() + 3_600_000) } },
      { upsert: true }
    );

    const q = await getIngestQueue();
    const { jobId } = await q.add({ sourceId: String(source._id) });
    await Source.updateOne({ _id: source._id }, { $set: { "processing.jobId": jobId } });

    void sourceId;
    return jsonOk({ duplicate: false, sourceId: String(source._id) }, existing ? 200 : 201);
  } catch (err) {
    return jsonError(err);
  }
}
