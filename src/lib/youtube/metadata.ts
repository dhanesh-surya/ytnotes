import { watchUrlFor, thumbnailFor } from "@/lib/youtube/parse";

export interface VideoMetadata {
  title: string;
  authorName?: string;
  thumbnailUrl?: string;
}

/**
 * Best-effort public metadata via YouTube oEmbed (no API key required).
 * Never throws — falls back to derived defaults.
 */
export async function fetchVideoMetadata(videoId: string): Promise<VideoMetadata> {
  const fallback: VideoMetadata = {
    title: `YouTube video ${videoId}`,
    thumbnailUrl: thumbnailFor(videoId),
    authorName: undefined,
  };
  try {
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      watchUrlFor(videoId)
    )}&format=json`;
    const res = await fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(5_000) });
    if (!res.ok) return fallback;
    const json = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    return {
      title: json.title || fallback.title,
      authorName: json.author_name,
      thumbnailUrl: json.thumbnail_url || thumbnailFor(videoId),
    };
  } catch {
    return fallback;
  }
}
