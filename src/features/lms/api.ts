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

export interface InstitutionItem { id: string; name: string; slug: string; role: string | null }
export interface DepartmentItem { id: string; name: string; code?: string; description?: string }
export interface ProgramItem {
  id: string; degree: string; name: string; termType: string; durationMonths: number;
  startDate: string; endDate: string; status: string; tutorCount: number;
}
export interface ProgramDetail {
  id: string; degree: string; name: string; termType: string; durationMonths: number;
  startDate: string; endDate: string; status: string;
  tutors: { id: string; name: string }[];
  semesters: { id: string; number: number; name: string; startDate: string; endDate: string; subjects: SubjectItem[] }[];
}
export interface SubjectItem { id: string; name: string; code: string; type: string; tutorId: string | null }
export interface TutorItem { id: string; name: string; email: string; employeeId?: string; faculty?: string; subjectCount: number; hasLogin: boolean }
export interface StudentItem { id: string; name: string; email: string; degreeLevel?: string; semester?: number; cgpa?: number; attendance?: number; status: string; hasLogin: boolean }

export const listInstitutions = () => request<{ items: InstitutionItem[] }>("/api/v1/lms/institutions");
export const createInstitution = (name: string) =>
  request<{ institution: InstitutionItem }>("/api/v1/lms/institutions", { method: "POST", body: JSON.stringify({ name }) });

export const listDepartments = () => request<{ items: DepartmentItem[] }>("/api/v1/lms/departments");
export const createDepartment = (data: Partial<DepartmentItem> & { name: string }) =>
  request<{ department: DepartmentItem }>("/api/v1/lms/departments", { method: "POST", body: JSON.stringify(data) });
export const deleteDepartment = (id: string) => request<{ deleted: boolean }>(`/api/v1/lms/departments/${id}`, { method: "DELETE" });

export const listPrograms = () => request<{ items: ProgramItem[] }>("/api/v1/lms/programs");
export const createProgram = (data: {
  degree: string; name: string; termType: string; durationMonths: number; startDate: string;
  departmentId?: string; tutorIds?: string[];
}) => request<{ program: { id: string } }>("/api/v1/lms/programs", { method: "POST", body: JSON.stringify(data) });
export const getProgram = (id: string) => request<{ program: ProgramDetail }>(`/api/v1/lms/programs/${id}`);
export const deleteProgram = (id: string) => request<{ deleted: boolean }>(`/api/v1/lms/programs/${id}`, { method: "DELETE" });
export const launchProgram = (id: string) => request<{ program: { id: string; status: string } }>(`/api/v1/lms/programs/${id}/launch`, { method: "POST" });

export const createSemester = (programId: string, number: number) =>
  request<{ semester: { id: string } }>("/api/v1/lms/semesters", { method: "POST", body: JSON.stringify({ programId, number }) });
export const deleteSemester = (id: string) => request<{ deleted: boolean }>(`/api/v1/lms/semesters/${id}`, { method: "DELETE" });

export const createSubject = (data: { semesterId: string; name: string; code?: string; type: string; tutorId?: string }) =>
  request<{ subject: SubjectItem }>("/api/v1/lms/subjects", { method: "POST", body: JSON.stringify(data) });
export const updateSubject = (id: string, data: { name?: string; type?: string; tutorId?: string | null }) =>
  request<{ subject: SubjectItem }>(`/api/v1/lms/subjects/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteSubject = (id: string) => request<{ deleted: boolean }>(`/api/v1/lms/subjects/${id}`, { method: "DELETE" });

export const listTutors = () => request<{ items: TutorItem[] }>("/api/v1/lms/tutors");
export const createTutor = (data: { name: string; email: string; password?: string; departmentId?: string; employeeId?: string; faculty?: string }) =>
  request<{ tutor: TutorItem; credentials?: { email: string; password: string } | null }>("/api/v1/lms/tutors", { method: "POST", body: JSON.stringify(data) });
export const deleteTutor = (id: string) => request<{ deleted: boolean }>(`/api/v1/lms/tutors/${id}`, { method: "DELETE" });

export const listStudents = () => request<{ items: StudentItem[] }>("/api/v1/lms/students");
export const createStudent = (data: { name: string; email: string; password?: string; departmentId?: string; degreeLevel?: string; semester?: number }) =>
  request<{ student: StudentItem; credentials?: { email: string; password: string } | null }>("/api/v1/lms/students", { method: "POST", body: JSON.stringify(data) });
export const deleteStudent = (id: string) => request<{ deleted: boolean }>(`/api/v1/lms/students/${id}`, { method: "DELETE" });

export interface UnitItem { id: string; title: string; description?: string; order: number; resourceCount: number }
export interface ResourceItem { id: string; title: string; type: string; url?: string; content?: string; fileName?: string; fileSize?: number; mimeType?: string; duration?: number; order: number }
export interface EnrollmentItem { id: string; programId: string; studentId: string; status: string; progress: number; enrolledAt: string }
export interface ProgressItem { id: string; resourceId: string; completed: boolean; timeSpent: number }

export const listUnits = (subjectId: string) =>
  request<{ items: UnitItem[] }>(`/api/v1/lms/units?subjectId=${subjectId}`);
export const getUnit = (id: string) =>
  request<{ unit: UnitItem & { subjectId: string }; resources: ResourceItem[] }>(`/api/v1/lms/units/${id}`);
export const createUnit = (data: { subjectId: string; title: string; description?: string; order?: number }) =>
  request<{ unit: { id: string; title: string; order: number } }>("/api/v1/lms/units", { method: "POST", body: JSON.stringify(data) });
export const updateUnit = (id: string, data: { title?: string; description?: string; order?: number }) =>
  request<{ unit: { id: string; title: string; order: number } }>(`/api/v1/lms/units/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteUnit = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/lms/units/${id}`, { method: "DELETE" });

export const listResources = (unitId: string) =>
  request<{ items: ResourceItem[] }>(`/api/v1/lms/resources?unitId=${unitId}`);
export const getResource = (id: string) =>
  request<{ resource: ResourceItem }>(`/api/v1/lms/resources/${id}`);
export const createResource = (data: { unitId: string; title: string; type: string; url?: string; content?: string; fileName?: string; fileSize?: number; mimeType?: string; duration?: number }) =>
  request<{ resource: { id: string; title: string; type: string; order: number } }>("/api/v1/lms/resources", { method: "POST", body: JSON.stringify(data) });
export const deleteResource = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/lms/resources/${id}`, { method: "DELETE" });

export const listEnrollments = (programId?: string) =>
  request<{ items: EnrollmentItem[] }>(`/api/v1/lms/enrollments${programId ? `?programId=${programId}` : ""}`);
export const createEnrollment = (data: { programId: string; studentId: string }) =>
  request<{ enrollment: { id: string; status: string } }>("/api/v1/lms/enrollments", { method: "POST", body: JSON.stringify(data) });
export const deleteEnrollment = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/lms/enrollments/${id}`, { method: "DELETE" });

export const markProgress = (data: { resourceId: string; completed?: boolean; timeSpent?: number }) =>
  request<{ progress: ProgressItem }>("/api/v1/lms/progress", { method: "POST", body: JSON.stringify(data) });
export const listProgress = (resourceId?: string) =>
  request<{ items: ProgressItem[] }>(`/api/v1/lms/progress${resourceId ? `?resourceId=${resourceId}` : ""}`);

export interface TutorCourseItem { id: string; title: string; description?: string; status: string; sourceCount: number; unitCount: number; totalWords: number; createdAt: string }
export interface TutorSourceItem { id: string; sourceId: string; title: string; type: string; status: string; error?: string }

export const listTutorCourses = () => request<{ items: TutorCourseItem[] }>("/api/v1/lms/tutor-courses");
export const createTutorCourse = (data: { title: string; description?: string }) =>
  request<{ course: { id: string; title: string; status: string } }>("/api/v1/lms/tutor-courses", { method: "POST", body: JSON.stringify(data) });
export const getTutorCourse = (id: string) =>
  request<{ course: TutorCourseItem; sources: TutorSourceItem[] }>(`/api/v1/lms/tutor-courses/${id}`);
export const deleteTutorCourse = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/lms/tutor-courses/${id}`, { method: "DELETE" });

export const addTutorSource = (courseId: string, data: { url: string; type?: string; manualTranscript?: string }) =>
  request<{ source: TutorSourceItem }>(`/api/v1/lms/tutor-courses/${courseId}/sources`, { method: "POST", body: JSON.stringify(data) });
export const listTutorSources = (courseId: string) =>
  request<{ items: TutorSourceItem[] }>(`/api/v1/lms/tutor-courses/${courseId}/sources`);

export const generateTutorCourse = (id: string) =>
  request<{ course: { id: string; status: string; unitCount: number }; message: string }>(`/api/v1/lms/tutor-courses/${id}/generate`, { method: "POST" });
export const publishTutorCourse = (id: string) =>
  request<{ course: { id: string; status: string } }>(`/api/v1/lms/tutor-courses/${id}/publish`, { method: "POST" });
