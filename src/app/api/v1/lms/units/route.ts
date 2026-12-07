import { connectMongo } from "@/lib/db";
import { Subject } from "@/lib/db/models/lms/subject";
import { Unit } from "@/lib/db/models/lms/unit";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { unitSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-units-route");

export async function GET(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const { searchParams } = new URL(req.url);
    const subjectId = searchParams.get("subjectId");
    const filter: Record<string, unknown> = { institutionId: lms.institutionId };
    if (subjectId) filter.subjectId = subjectId;
    const units = await Unit.find(filter).sort({ order: 1 }).lean({ virtuals: false });
    return jsonOk({ items: units.map((u) => ({ ...u, id: String(u._id) })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list units failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor"]);
    await connectMongo();
    const body = await readJson(req, unitSchema);

    const subject = await Subject.findOne({ _id: body.subjectId, institutionId: lms.institutionId });
    if (!subject) throw AppError.notFound("Subject not found");

    const order = body.order ?? (await Unit.countDocuments({ subjectId: subject._id }));

    const unit = await Unit.create({
      institutionId: lms.institutionId,
      subjectId: subject._id,
      title: body.title,
      description: body.description,
      order,
    });

    return jsonOk({ unit: { id: String(unit._id), title: unit.title, order: unit.order } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create unit failed");
    return jsonError(err);
  }
}
