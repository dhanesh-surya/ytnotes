import { queueDriver } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import type { IngestQueue, IngestWorker } from "@/lib/queue/types";
import { processIngestJob } from "@/lib/pipeline";

const log = createLogger("queue");

let singleton: IngestQueue | null = null;

export async function getIngestQueue(): Promise<IngestQueue> {
  const driver = queueDriver();
  if (driver === "bull") {
    const { createBullIngestQueue } = await import("@/lib/queue/bull");
    singleton ??= createBullIngestQueue();
    return singleton;
  }
  const { createMemoryIngestQueue } = await import("@/lib/queue/memory");
  singleton ??= createMemoryIngestQueue();
  return singleton;
}

/** Entry point used by the standalone worker process. */
export async function startIngestWorker(): Promise<IngestWorker> {
  const driver = queueDriver();
  if (driver === "memory") {
    log.warn(
      "QUEUE_DRIVER=memory: jobs execute inside the web process; `npm run worker` is not required"
    );
    return { close: async () => {} };
  }
  const { startBullIngestWorker } = await import("@/lib/queue/bull");
  return startBullIngestWorker(processIngestJob);
}
