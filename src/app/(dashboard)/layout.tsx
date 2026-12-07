import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { AppShell } from "@/components/app-shell";
import { createLogger } from "@/lib/logger";
import { connectMongo } from "@/lib/db";
import { Membership } from "@/lib/db/models/lms/membership";

const log = createLogger("dashboard-layout");

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let user;
  try {
    user = await getSessionUser();
  } catch (err) {
    if (err instanceof AppError && err.status === 401) throw redirect("/sign-in");
    throw new Error(
      `Could not load your session. Is MONGODB_URI set in .env? (${
        err instanceof Error ? err.message : String(err)
      })`
    );
  }
  if (!user) redirect("/sign-in");
  log.debug({ userId: user.id }, "dashboard session");

  let lmsRole: string | null = null;
  try {
    await connectMongo();
    const membership = await Membership.findOne({ userId: user.id, status: "active" }).sort({ createdAt: -1 });
    if (membership) lmsRole = membership.role;
  } catch {
    // LMS not set up yet
  }

  return (
    <AppShell user={{ name: user.name, email: user.email, role: user.role, lmsRole }}>{children}</AppShell>
  );
}
