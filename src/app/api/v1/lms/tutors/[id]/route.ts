import { connectMongo } from "@/lib/db";
import { TutorProfile } from "@/lib/db/models/lms/tutor-profile";
import { requireLms } from "@/lib/lms/context";
import { jsonOk, jsonError, objectId, readJson } from "@/lib/api";
import { tutorSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-tutor-route");

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const body = await readJson(req, tutorSchema);
    const tutor = await TutorProfile.findOneAndUpdate(
      { _id: id, institutionId: lms.institutionId },
      { $set: body },
      { new: true }
    );
    if (!tutor) throw AppError.notFound("Tutor not found");
    return jsonOk({ tutor: { id: String(tutor._id), name: tutor.name, email: tutor.email } });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "update tutor failed");
    return jsonError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const lms = await requireLms(["admin"]);
    await connectMongo();
    const id = objectId((await ctx.params).id);
    const deleted = await TutorProfile.deleteOne({ _id: id, institutionId: lms.institutionId });
    if (!deleted.deletedCount) throw AppError.notFound("Tutor not found");
    return jsonOk({ deleted: true });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "delete tutor failed");
    return jsonError(err);
  }
}
