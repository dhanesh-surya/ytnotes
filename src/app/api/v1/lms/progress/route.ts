import { connectMongo } from "@/lib/db";
import { Resource } from "@/lib/db/models/lms/resource";
import { Progress } from "@/lib/db/models/lms/progress";
import { StudentProfile } from "@/lib/db/models/lms/student-profile";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-progress-route");

const markSchema = z.object({
  resourceId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"),
  completed: z.boolean().default(true),
  timeSpent: z.number().min(0).optional(),
});

export async function GET(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const { searchParams } = new URL(req.url);
    const resourceId = searchParams.get("resourceId");
    const filter: Record<string, unknown> = { institutionId: lms.institutionId };
    if (resourceId) filter.resourceId = resourceId;
    const items = await Progress.find(filter).lean({ virtuals: false });
    return jsonOk({ items: items.map((p) => ({ ...p, id: String(p._id), resourceId: String(p.resourceId) })) });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list progress failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const lms = await requireLms(["admin", "tutor", "student"]);
    await connectMongo();
    const body = await readJson(req, markSchema);

    const profile = await StudentProfile.findOne({ userId: lms.userId, institutionId: lms.institutionId });
    if (!profile) throw AppError.forbidden("No student profile found");

    const resource = await Resource.findOne({ _id: body.resourceId, institutionId: lms.institutionId });
    if (!resource) throw AppError.notFound("Resource not found");

    const progress = await Progress.findOneAndUpdate(
      { studentId: profile._id, resourceId: resource._id },
      {
        $set: {
          institutionId: lms.institutionId,
          completed: body.completed,
          completedAt: body.completed ? new Date() : undefined,
          ...(body.timeSpent !== undefined && { timeSpent: body.timeSpent }),
        },
      },
      { upsert: true, new: true }
    );

    return jsonOk({ progress: { id: String(progress._id), completed: progress.completed, timeSpent: progress.timeSpent } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "mark progress failed");
    return jsonError(err);
  }
}
