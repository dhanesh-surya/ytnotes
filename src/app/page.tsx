import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { createLogger } from "@/lib/logger";

const log = createLogger("home");

export const dynamic = "force-dynamic";

export default async function Home() {
  let signedIn = false;
  try {
    signedIn = Boolean(await getSessionUser());
  } catch (err) {
    log.warn({ err }, "session lookup failed (is MONGODB_URI set in .env?)");
  }
  redirect(signedIn ? "/dashboard" : "/sign-in");
}
