import type { SourceStatus } from "@/lib/dto";

const MAP: Record<SourceStatus, { label: string; variant: string }> = {
  queued: { label: "Queued", variant: "outline-secondary" },
  processing: { label: "Processing", variant: "secondary" },
  ready: { label: "Ready", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
};

export function StatusBadge({ status }: { status: SourceStatus }) {
  const m = MAP[status] ?? MAP.queued;
  return <span className={`badge ${m.variant}`}>{m.label}</span>;
}

export function stageLabel(stage?: string): string {
  switch (stage) {
    case "fetch_metadata":
      return "Fetching title & metadata";
    case "fetch_transcript":
      return "Fetching transcript";
    case "transcribe_audio":
      return "Transcribing video audio";
    case "extract_text":
      return "Extracting text from document";
    case "chunking":
      return "Splitting into topic chunks";
    default:
      return "Waiting in queue";
  }
}

export function formatDuration(totalSeconds?: number): string | null {
  if (!totalSeconds) return null;
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return m > 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m ${String(s).padStart(2, "0")}s`;
}
