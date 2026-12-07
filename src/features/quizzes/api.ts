import type { ApiQuiz, CourseDifficulty, SubmitQuizResponseDto } from "@/lib/dto";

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

export const generateQuiz = (
  sourceId: string,
  difficulty: Exclude<CourseDifficulty, undefined> = "beginner",
  questionCount = 8,
  language: ContentLanguage = "en"
) =>
  request<{ quiz: ApiQuiz; provider: string }>(`/api/v1/sources/${sourceId}/quiz`, {
    method: "POST",
    body: JSON.stringify({ difficulty, questionCount, language }),
  });

export const getQuiz = (id: string) => request<ApiQuiz>(`/api/v1/quizzes/${id}`);

export const submitQuiz = (id: string, answers: string[]) =>
  request<SubmitQuizResponseDto>(`/api/v1/quizzes/${id}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });

export const deleteQuiz = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/quizzes/${id}`, { method: "DELETE" });

export const listQuizzes = (limit = 20) =>
  request<{ items: ApiQuiz[]; total: number }>(`/api/v1/quizzes?limit=${limit}`);
