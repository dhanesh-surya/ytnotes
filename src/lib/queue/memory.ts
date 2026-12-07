import { randomUUID } from "node:crypto";
import type { IngestQueue, IngestSourceJobData } from "@/lib/queue/types";
import { processIngestJob } from "@/lib/pipeline";
import { createLogger } from "@/lib/logger";

const log = createLogger("queue:memory");

/**
 * Zero-infra dev adapter: jobs run in-process right after add().
 * Not for production — use QUEUE_DRIVER=bull with Upstash Redis instead.
 */
export function createMemoryIngestQueue(): IngestQueue {
  return {
    mode: "memory",
    async add(data: IngestSourceJobData) {
      const jobId = randomUUID();
      // Fire-and-forget; the worker role is the web process in dev.
      queueMicrotask(async () => {
        try {
          await processIngestJob(data);
        } catch (err) {
          log.error({ err, jobId }, "in-process job failed");
        }
      });
      return { jobId };
    },
  };
}
