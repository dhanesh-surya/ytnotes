import mongoose from "mongoose";
import { env, queueDriver, aiProviderId, emailTransport, googleOAuthConfigured } from "@/lib/env";
import { jsonOk } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  let db: "connected" | "not_configured" | "not_connected" = "not_connected";
  if (env.MONGODB_URI) {
    db = mongoose.connection.readyState === 1 ? "connected" : "not_connected";
  } else {
    db = "not_configured";
  }
  return jsonOk({
    ok: true,
    service: "blnk-api",
    version: "0.1.0",
    time: new Date().toISOString(),
    config: {
      db,
      queue: queueDriver(),
      ai: aiProviderId(),
      email: emailTransport(),
      googleOAuth: googleOAuthConfigured(),
    },
  });
}
