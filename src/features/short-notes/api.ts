import type { ApiShortNote } from "@/lib/dto";

type ContentLanguage = "en" | "hi";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (body as { error?: { message?: string } } | null)?.error?.message ??
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export const createShortNote = (
  sourceId: string,
  topicCount = 10,
  language: ContentLanguage = "en",
  coverage: "batch" | "all" = "batch"
) =>
  request<{ shortNote: ApiShortNote; provider: string }>("/api/v1/short-notes", {
    method: "POST",
    body: JSON.stringify({ sourceId, topicCount, language, coverage }),
  });

export const extendShortNote = (id: string, topicCount = 10) =>
  request<{ shortNote: ApiShortNote; addedCount: number }>(`/api/v1/short-notes/${id}/extend`, {
    method: "POST",
    body: JSON.stringify({ topicCount }),
  });

export const getShortNote = (id: string) =>
  request<{ shortNote: ApiShortNote }>(`/api/v1/short-notes/${id}`);

export const listShortNotes = (limit = 30) =>
  request<{ items: ApiShortNote[]; total: number }>(`/api/v1/short-notes?limit=${limit}`);

export const deleteShortNote = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/short-notes/${id}`, { method: "DELETE" });
