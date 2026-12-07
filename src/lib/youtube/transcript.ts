import {
  YoutubeTranscript,
  type TranscriptResponse,
} from "youtube-transcript";
import { createLogger } from "@/lib/logger";
import { transcribeVideo } from "./speech-to-text";

const log = createLogger("youtube-transcript");

export interface RawCue {
  text: string;
  start: number;
  end: number;
}

export class TranscriptUnavailableError extends Error {
  constructor(videoId: string, reason: string) {
    super(`No transcript available for ${videoId}: ${reason}`);
    this.name = "TranscriptUnavailableError";
  }
}

/**
 * Fetches captions server-side, preferring the configured language (default
 * english) but falling back to any available track (e.g. a video with only
 * Hindi captions), and finally falling back to the YouTube InnerTube player
 * API if the `youtube-transcript` scraper fails.
 */
export async function fetchVideoTranscript(videoId: string): Promise<RawCue[]> {
  const lang = process.env.TRANSCRIPT_LANG || "en";

  // 1. Try preferred language via youtube-transcript.
  try {
    const responses = await retryAsync(
      () => YoutubeTranscript.fetchTranscript(videoId, { lang }),
      { attempts: 2, baseDelayMs: 1_000, label: `transcript:${videoId}` }
    );
    const cues = toCues(responses);
    if (cues.length > 0) return cues;
  } catch (err) {
    log.debug({ err, videoId, lang }, "preferred-lang caption fetch failed, trying any language");
  }

  // 2. Retry without lang so youtube-transcript picks any available track.
  try {
    const responses = await retryAsync(
      () => YoutubeTranscript.fetchTranscript(videoId),
      { attempts: 2, baseDelayMs: 1_000, label: `transcript:${videoId}:any-lang` }
    );
    const cues = toCues(responses);
    if (cues.length > 0) return cues;
  } catch (err) {
    log.warn({ err, videoId }, "youtube-transcript any-lang failed, trying InnerTube fallback");
  }

  // 3. Direct InnerTube player API fallback.
  const innerTubeCues = await fetchInnerTubeCaptions(videoId, lang);
  if (innerTubeCues.length > 0) return innerTubeCues;

  throw new TranscriptUnavailableError(videoId, "No captions found via YouTube or InnerTube");
}

export async function fetchVideoTranscriptForImport(
  videoId: string,
  onTranscribing?: () => Promise<void>
): Promise<{ cues: RawCue[]; transcriptSource: "captions" | "speech_to_text" }> {
  try {
    const cues = await fetchVideoTranscript(videoId);
    if (cues.length > 0) return { cues, transcriptSource: "captions" };
  } catch (err) {
    log.warn({ err, videoId }, "caption import failed");
  }
  await onTranscribing?.();
  return { cues: await transcribeVideo(videoId), transcriptSource: "speech_to_text" };
}

export function toCues(responses: TranscriptResponse[]): RawCue[] {
  // youtube-transcript v1.3+ returns offset/duration in milliseconds (e.g. 3680),
  // whereas some mocks/older versions use seconds (e.g. 3).
  const isMs = responses.some((r) => r.duration > 300 || r.offset > 86_400);
  const divisor = isMs ? 1_000 : 1;
  return responses
    .map((r) => {
      const start = Math.round(r.offset / divisor);
      const end = Math.round((r.offset + r.duration) / divisor);
      return {
        text: r.text.replace(/\s+/g, " ").trim(),
        start,
        end: Math.max(end, start + 1),
      };
    })
    .filter((c) => c.text.length > 0);
}

interface InnerTubeTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: Array<{ utf8?: string }>;
}

async function fetchInnerTubeCaptions(videoId: string, preferredLang: string): Promise<RawCue[]> {
  try {
    const playerRes = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "com.google.android.youtube/20.10.38 (Linux; U; Android 14)",
      },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: "ANDROID",
            clientVersion: "20.10.38",
            hl: preferredLang,
            gl: "US",
          },
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!playerRes.ok) return [];
    const data = (await playerRes.json()) as {
      captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: InnerTubeTrack[] } };
    };
    const tracks = data.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    if (tracks.length === 0) return [];

    const track =
      tracks.find((t) => t.languageCode === preferredLang && t.kind !== "asr") ??
      tracks.find((t) => t.languageCode === preferredLang) ??
      tracks.find((t) => t.kind !== "asr") ??
      tracks[0];
    if (!track?.baseUrl) return [];

    const url = new URL(track.baseUrl);
    url.searchParams.set("fmt", "json3");
    const capRes = await fetch(url.toString(), { signal: AbortSignal.timeout(15_000) });
    if (!capRes.ok) return [];
    const capJson = (await capRes.json()) as { events?: Json3Event[] };
    const events = capJson.events ?? [];

    return events
      .map((ev) => {
        const text = (ev.segs ?? [])
          .map((s) => s.utf8 ?? "")
          .join("")
          .replace(/\s+/g, " ")
          .trim();
        const start = Math.round((ev.tStartMs ?? 0) / 1000);
        const end = Math.round(((ev.tStartMs ?? 0) + (ev.dDurationMs ?? 0)) / 1000);
        return { text, start, end: Math.max(end, start + 1) };
      })
      .filter((c) => c.text.length > 0);
  } catch (err) {
    log.warn({ err, videoId }, "InnerTube caption fallback failed");
    return [];
  }
}

async function retryAsync<T>(
  fn: () => Promise<T>,
  opts: { attempts: number; baseDelayMs: number; label: string }
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < opts.attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const delay = opts.baseDelayMs * 2 ** i;
      const msg = err instanceof Error ? err.message : String(err);
      // Video without captions (or without the requested language) will
      // never succeed by retrying.
      if (/not available|No transcripts? are available|VideoUnavailable|disabled/i.test(msg))
        throw err;
      await new Promise((res) => setTimeout(res, delay));
    }
  }
  throw lastErr;
}
