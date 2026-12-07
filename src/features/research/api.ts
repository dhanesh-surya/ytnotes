import type { ApiResearchProject } from "@/lib/dto";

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

export const listResearchProjects = () =>
  request<{ items: ApiResearchProject[]; total: number }>("/api/v1/research");

export const createResearchProject = (title: string, sourceIds: string[]) =>
  request<{ project: ApiResearchProject }>("/api/v1/research", {
    method: "POST",
    body: JSON.stringify({ title, sourceIds }),
  });

export const getResearchProject = (id: string) =>
  request<{ project: ApiResearchProject }>(`/api/v1/research/${id}`);

export const deleteResearchProject = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/research/${id}`, { method: "DELETE" });

export const askResearch = (id: string, question: string) =>
  request<{ project: ApiResearchProject; provider: string }>(`/api/v1/research/${id}/ask`, {
    method: "POST",
    body: JSON.stringify({ question }),
  });
