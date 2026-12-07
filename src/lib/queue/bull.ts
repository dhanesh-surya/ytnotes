import IORedis from "ioredis";
import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { env, assertRuntimeConfig } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { INGEST_SOURCE_QUEUE, type IngestQueue, type IngestWorker } from "@/lib/queue/types";
import type { IngestSourceJobData } from "@/lib/queue/types";

const log = createLogger("queue:bull");

function connection(): ConnectionOptions {
  assertRuntimeConfig();
  return new IORedis(env.UPSTASH_REDIS_URL, {
    password: env.UPSTASH_REDIS_TOKEN || undefined,
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
    connectTimeout: 10_000,
    // Upstash disconnects idle connections aggressively.
    keepAlive: 30_000,
    retryStrategy: (attempt) => Math.min(attempt * 500, 5_000),
  }) as unknown as ConnectionOptions;
}

const QUEUE_OPTIONS = {
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential" as const, delay: 2_000 },
    removeOnComplete: { age: 60 * 60 * 24, count: 500 },
    removeOnFail: { age: 60 * 60 * 24 * 7 },
  },
};

let queue: Queue<IngestSourceJobData> | null = null;
function getQueue(): Queue<IngestSourceJobData> {
  queue ??= new Queue<IngestSourceJobData>(INGEST_SOURCE_QUEUE, {
    connection: connection(),
    ...QUEUE_OPTIONS,
  });
  return queue;
}

export function createBullIngestQueue(): IngestQueue {
  return {
    mode: "bull",
    async add(data: IngestSourceJobData) {
      const job = await getQueue().add("ingest", data);
      return { jobId: String(job.id) };
    },
  };
}

export async function startBullIngestWorker(
  handler: (data: IngestSourceJobData) => Promise<void>
): Promise<IngestWorker> {
  const worker = new Worker<IngestSourceJobData>(
    INGEST_SOURCE_QUEUE,
    async (job) => {
      await handler(job.data);
    },
    {
      connection: connection(),
      concurrency: 1,
      maxStalledCount: 2,
      // Upstash disconnects idle blocking clients; BullMQ reconnects transparently.
      lockDuration: 60_000,
    }
  );
  worker.on("completed", (job) => log.info({ jobId: job.id }, "job completed"));
  worker.on("failed", (job, err) =>
    log.error({ jobId: job?.id, attempts: job?.attemptsMade, err: err.message }, "job failed")
  );
  log.info({ queue: INGEST_SOURCE_QUEUE }, "worker started");
  return {
    close: async () => {
      await worker.close();
    },
  };
}
