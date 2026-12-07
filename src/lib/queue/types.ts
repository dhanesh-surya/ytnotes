export const INGEST_SOURCE_QUEUE = "ingest-source" as const;

export interface IngestSourceJobData {
  sourceId: string;
}

export interface IngestQueue {
  mode: "memory" | "bull";
  add(data: IngestSourceJobData): Promise<{ jobId: string }>;
}

export interface IngestWorker {
  close(): Promise<void>;
}
