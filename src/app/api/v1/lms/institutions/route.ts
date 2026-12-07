import crypto from "node:crypto";
import { connectMongo } from "@/lib/db";
import { Institution } from "@/lib/db/models/lms/institution";
import { Membership } from "@/lib/db/models/lms/membership";
import { requireUser } from "@/lib/auth/server";
import { getLmsMemberships } from "@/lib/lms/context";
import { jsonOk, jsonError, readJson } from "@/lib/api";
import { createInstitutionSchema } from "@/lib/lms/schemas";
import { AppError } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("lms-institutions-route");

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "inst"}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function GET() {
  try {
    const user = await requireUser();
    await connectMongo();
    const memberships = await getLmsMemberships(user.id);
    const ids = memberships.map((m) => m.institutionId);
    const institutions = await Institution.find({ _id: { $in: ids } }).sort({ createdAt: 1 }).lean();
    const items = institutions.map((i) => {
      const membership = memberships.find((m) => String(m.institutionId) === String(i._id));
      return { id: String(i._id), name: i.name, slug: i.slug, role: membership?.role ?? null };
    });
    return jsonOk({ items });
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "list institutions failed");
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await connectMongo();
    const body = await readJson(req, createInstitutionSchema);

    const institution = await Institution.create({ name: body.name.trim(), slug: slugify(body.name) });
    await Membership.create({
      userId: user.id,
      institutionId: institution._id,
      role: "admin",
      status: "active",
    });

    return jsonOk({ institution: { id: String(institution._id), name: institution.name, role: "admin" } }, 201);
  } catch (err) {
    if (!(err instanceof AppError)) log.error({ err }, "create institution failed");
    return jsonError(err);
  }
}
