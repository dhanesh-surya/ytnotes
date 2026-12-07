import { startIngestWorker } from "@/lib/queue";
import { queueDriver, env } from "@/lib/env";
import { connectMongo } from "@/lib/db";
import { createLogger } from "@/lib/logger";

const log = createLogger("worker");

async function main() {
  log.info(
    { driver: queueDriver(), ai: env.AI_PROVIDER, model: env.GEMINI_MODEL },
    "blnk worker starting"
  );
  await connectMongo();
  const worker = await startIngestWorker();

  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    log.info({ signal }, "worker shutting down");
    worker
      .close()
      .catch((err) => log.error({ err }, "error while closing"))
      .finally(() => process.exit(0));
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  log.error({ err }, "worker failed to start");
  process.exit(1);
});
