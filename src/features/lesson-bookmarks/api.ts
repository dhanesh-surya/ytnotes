export interface LessonBookmark {
  id: string;
  userId: string;
  courseId: string;
  lessonIndex: number;
  courseTitle: string;
  lessonTitle: string;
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

export const listLessonBookmarks = (courseId?: string) =>
  request<{ items: LessonBookmark[] }>(
    `/api/v1/lesson-bookmarks${courseId ? `?courseId=${courseId}` : ""}`
  );

export const addLessonBookmark = (data: {
  courseId: string;
  lessonIndex: number;
  courseTitle: string;
  lessonTitle: string;
}) =>
  request<{ bookmark: LessonBookmark }>("/api/v1/lesson-bookmarks", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const removeLessonBookmark = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/lesson-bookmarks/${id}`, { method: "DELETE" });
