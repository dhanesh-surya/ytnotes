import { getAuth } from "@/lib/auth/server";
import { createLogger } from "@/lib/logger";

const log = createLogger("auth-handler");

async function handle(req: Request): Promise<Response> {
  try {
    const auth = await getAuth();
    return await auth.handler(req);
  } catch (err) {
    log.error({ err }, "auth handler failed (is MONGODB_URI configured?)");
    return Response.json(
      { error: { code: "service_unavailable", message: "Auth is not configured. Check .env (MONGODB_URI)." } },
      { status: 503 }
    );
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
