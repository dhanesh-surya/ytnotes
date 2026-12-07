import { connectMongo } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import { Membership, type LmsRole } from "@/lib/db/models/lms/membership";
import { AppError } from "@/lib/errors";

export interface LmsContext {
  userId: string;
  institutionId: string;
  role: LmsRole;
}

/** All institution memberships for the current user. */
export async function getLmsMemberships(userId: string) {
  await connectMongo();
  return Membership.find({ userId, status: "active" })
    .sort({ createdAt: 1 })
    .lean({ virtuals: false });
}

/**
 * Resolve the acting user's LMS context (institution + role) and enforce that
 * the role is allowed. Picks the first active membership matching a required
 * role. Throws 401 if signed out, 403 if not a member with a required role.
 */
export async function requireLms(roles: LmsRole[]): Promise<LmsContext> {
  const user = await getSessionUser();
  if (!user) throw AppError.unauthorized();
  const memberships = await getLmsMemberships(user.id);
  const match = memberships.find((m) => roles.includes(m.role));
  if (!match) {
    throw AppError.forbidden("You do not have access to this area of the institution");
  }
  return {
    userId: user.id,
    institutionId: String(match.institutionId),
    role: match.role,
  };
}

/** True if the current user has any active membership (used to gate nav). */
export async function hasLmsMembership(userId: string): Promise<boolean> {
  try {
    const memberships = await getLmsMemberships(userId);
    return memberships.length > 0;
  } catch {
    return false;
  }
}
