import { getSessionUser } from "@/lib/auth/server";
import { createLogger } from "@/lib/logger";
import { HomePage } from "@/components/landing/home-page";

const log = createLogger("home");

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ logged_out?: string }>;
}) {
  const params = await searchParams;
  const loggedOut = params?.logged_out === "1";

  let signedIn = false;
  try {
    signedIn = Boolean(await getSessionUser());
  } catch (err) {
    log.warn({ err }, "session lookup failed (is MONGODB_URI set in .env?)");
  }
  return <HomePage signedIn={signedIn} loggedOut={loggedOut} />;
}
