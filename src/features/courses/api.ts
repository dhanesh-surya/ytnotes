import type {
  ApiCourse,
  CourseDifficulty,
  CourseLessonDto,
  LessonContentOptions,
} from "@/lib/dto";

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

export const generateCourse = (sourceId: string, difficulty: CourseDifficulty = "beginner", language: ContentLanguage = "en") =>
  request<{ course: ApiCourse; provider: string }>("/api/v1/courses", {
    method: "POST",
    body: JSON.stringify({ sourceId, difficulty, language }),
  });

export const getCourse = (id: string) => request<ApiCourse>(`/api/v1/courses/${id}`);

export const deleteCourse = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/courses/${id}`, { method: "DELETE" });

export const listCourses = (limit = 20) =>
  request<{ items: ApiCourse[]; total: number }>(`/api/v1/courses?limit=${limit}`);

export const generateLessonContent = (
  courseId: string,
  index: number,
  options: LessonContentOptions = { format: "paragraph" }
) =>
  request<{ lesson: CourseLessonDto; provider: string }>(
    `/api/v1/courses/${courseId}/lessons/${index}/content`,
    {
      method: "POST",
      body: JSON.stringify(options),
    }
  );
