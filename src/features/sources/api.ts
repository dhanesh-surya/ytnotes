import type { ApiSource, AskResponse, ChunksResponse, SummarizeResponse, SummaryStyle } from "@/lib/dto";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const isForm = init?.body instanceof FormData;
  const res = await fetch(url, {
    ...init,
    headers: isForm ? {} : { "content-type": "application/json", ...init?.headers },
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

export function createSource(url: string) {
  return request<{ duplicate: boolean; sourceId?: string; retried?: boolean; message?: string }>(
    "/api/v1/sources",
    { method: "POST", body: JSON.stringify({ type: "youtube", url }) }
  );
}

export function uploadSource(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<{ duplicate: boolean; sourceId?: string; message?: string }>(
    "/api/v1/sources/upload",
    { method: "POST", body: form }
  );
}

export const getSource = (id: string) => request<{ source: ApiSource }>(`/api/v1/sources/${id}`);

export const attachTranscript = (id: string, transcript: string) =>
  request<{ sourceId: string; status: string }>(`/api/v1/sources/${id}/transcript`, {
    method: "POST",
    body: JSON.stringify({ transcript }),
  });

export const getChunks = (id: string, limit = 60) =>
  request<ChunksResponse>(`/api/v1/sources/${id}/chunks?limit=${limit}`);

export const runSummary = (id: string, style: SummaryStyle = "standard") =>
  request<SummarizeResponse>(`/api/v1/sources/${id}/summarize`, {
    method: "POST",
    body: JSON.stringify({ style }),
  });

export const askSource = (
  id: string,
  question: string,
  history: { role: "user" | "assistant"; content: string }[] = []
) =>
  request<AskResponse>(`/api/v1/sources/${id}/ask`, {
    method: "POST",
    body: JSON.stringify({ question, history }),
  });

export const deleteSource = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/sources/${id}`, { method: "DELETE" });

export const listSources = (limit = 20) =>
  request<{ items: ApiSource[]; total: number }>(`/api/v1/sources?limit=${limit}`);
