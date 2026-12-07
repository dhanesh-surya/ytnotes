export interface SavedQuestion {
  id: string;
  userId: string;
  sourceId?: string;
  quizId?: string;
  question: string;
  type: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  language?: string;
  labels: string[];
  createdAt: string;
  updatedAt: string;
}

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

export const saveQuestion = (data: {
  question: string;
  type: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  sourceId?: string;
  quizId?: string;
  language?: string;
  labels?: string[];
}) =>
  request<{ saved: SavedQuestion }>("/api/v1/saved-questions", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const listSavedQuestions = (label?: string, limit = 50) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (label) params.set("label", label);
  return request<{ items: SavedQuestion[]; total: number }>(`/api/v1/saved-questions?${params}`);
};

export const deleteSavedQuestion = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/saved-questions/${id}`, { method: "DELETE" });
