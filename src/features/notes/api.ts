import type { ApiNote, NoteStyle } from "@/lib/dto";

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

export const generateNotes = (sourceId: string, style: NoteStyle = "structured", language: ContentLanguage = "en") =>
  request<{ note: ApiNote; provider: string }>(`/api/v1/sources/${sourceId}/notes`, {
    method: "POST",
    body: JSON.stringify({ style, language }),
  });

export const getNote = (id: string) => request<{ note: ApiNote }>(`/api/v1/notes/${id}`);

export const listNotes = (limit = 20) =>
  request<{ items: ApiNote[]; total: number }>(`/api/v1/notes?limit=${limit}`);

export const deleteNote = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/notes/${id}`, { method: "DELETE" });
