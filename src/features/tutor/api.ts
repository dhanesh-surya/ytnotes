import type { ApiTutorSession, TutorModeDto } from "@/lib/dto";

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

export const listTutorSessions = () =>
  request<{ items: ApiTutorSession[]; total: number }>("/api/v1/tutor/sessions");

export const createTutorSession = (
  sourceId: string,
  opts?: { title?: string; mode?: TutorModeDto; language?: "en" | "hi" }
) =>
  request<{ session: ApiTutorSession }>("/api/v1/tutor/sessions", {
    method: "POST",
    body: JSON.stringify({ sourceId, ...opts }),
  });

export const getTutorSession = (id: string) =>
  request<{ session: ApiTutorSession }>(`/api/v1/tutor/sessions/${id}`);

export const updateTutorSession = (
  id: string,
  patch: { title?: string; mode?: TutorModeDto; language?: "en" | "hi"; clearMessages?: boolean }
) =>
  request<{ session: ApiTutorSession }>(`/api/v1/tutor/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });

export const sendTutorMessage = (
  id: string,
  question: string,
  opts?: { mode?: TutorModeDto; language?: "en" | "hi" }
) =>
  request<{ session: ApiTutorSession; provider: string }>(`/api/v1/tutor/sessions/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({ question, ...opts }),
  });

export const deleteTutorSession = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/tutor/sessions/${id}`, { method: "DELETE" });
