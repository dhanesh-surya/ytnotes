import { connectMongo } from "@/lib/db";
import { Unit } from "@/lib/db/models/lms/unit";
import { Resource } from "@/lib/db/models/lms/resource";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { resourceSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-resources-route");

export async function GET(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const { searchParams } = new URL(req.url);
    const unitId = searchParams.get("unitId");
    if (!unitId) throw AppError.badRequest("unitId query param required");
    const resources = await Resource.find({ unitId, institutionId: lms.institutionId }).sort({ order: 1 }).lean({ virtuals: false });
    return jsonOk({ items: resources.map((r) => ({ ...r, id: String(r._id) })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list resources failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const body = await readJson(req, resourceSchema);

    const unit = await Unit.findOne({ _id: body.unitId, institutionId: lms.institutionId });
    if (!unit) throw AppError.notFound("Unit not found");

    const order = body.order ?? (await Resource.countDocuments({ unitId: unit._id }));

    const resource = await Resource.create({
      institutionId: lms.institutionId,
      unitId: unit._id,
      title: body.title,
      type: body.type,
      url: body.url,
      content: body.content,
      fileName: body.fileName,
      fileSize: body.fileSize,
      mimeType: body.mimeType,
      duration: body.duration,
      order,
    });

    await Unit.updateOne({ _id: unit._id }, { $inc: { resourceCount: 1 } });

    return jsonOk({ resource: { id: String(resource._id), title: resource.title, type: resource.type, order: resource.order } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create resource failed");
    return jsonError(err);
  }
}
