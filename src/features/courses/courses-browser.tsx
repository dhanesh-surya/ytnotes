"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { deleteCourse } from "@/features/courses/api";
import { InlineText } from "@/components/ai-text";

export interface CourseListItem {
  id: string;
  sourceId: string;
  title: string;
  description: string;
  difficulty: string;
  lessonCount: number;
  generatedLessonCount: number;
  estimatedMinutes: number;
  createdAt: string;
  sourceTitle?: string;
  sourceType?: string;
}

type SortKey = "newest" | "lessons" | "shortest" | "alpha";

function difficultyBadgeClass(diff: string): string {
  if (diff === "advanced") return "bg-danger bg-opacity-10 text-danger";
  if (diff === "intermediate") return "bg-warning bg-opacity-10 text-warning";
  return "bg-success bg-opacity-10 text-success";
}

function sourceIcon(type?: string): string {
  if (type === "youtube") return "fa-brands fa-youtube";
  if (type === "pdf") return "fa-regular fa-file-pdf";
  if (type === "docx") return "fa-regular fa-file-word";
  return "fa-regular fa-file-lines";
}

export function CoursesBrowser({ initialCourses }: { initialCourses: CourseListItem[] }) {
  const [courses, setCourses] = useState<CourseListItem[]>(initialCourses);
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<"all" | "beginner" | "intermediate" | "advanced">("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalLessons = courses.reduce((sum, c) => sum + c.lessonCount, 0);
    const totalGenerated = courses.reduce((sum, c) => sum + c.generatedLessonCount, 0);
    const totalMinutes = courses.reduce((sum, c) => sum + (c.estimatedMinutes || 0), 0);
    return { totalLessons, totalGenerated, totalMinutes };
  }, [courses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = courses.filter((c) => {
      if (difficulty !== "all" && c.difficulty !== difficulty) return false;
      if (
        q &&
        !c.title.toLowerCase().includes(q) &&
        !c.description.toLowerCase().includes(q) &&
        !(c.sourceTitle ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "lessons") return b.lessonCount - a.lessonCount;
      if (sort === "shortest") return (a.estimatedMinutes || 0) - (b.estimatedMinutes || 0);
      if (sort === "alpha") return a.title.localeCompare(b.title);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [courses, search, difficulty, sort]);

  async function handleDelete(course: CourseListItem) {
    if (!window.confirm(`Delete "${course.title}"? This cannot be undone.`)) return;
    setDeletingId(course.id);
    try {
      await deleteCourse(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      toast.success("Course deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete course");
    } finally {
      setDeletingId(null);
    }
  }

  if (courses.length === 0) {
    return (
      <div className="card">
        <div className="card-body">
          <h5 className="card-title fw-semibold">No courses yet</h5>
          <p className="card-text text-muted mb-0">
            Pick a processed source above and generate a course outline in one click.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Stats Strip */}
      <div className="row g-2 mb-3">
        <div className="col-6 col-md-3">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Courses</small>
            <span className="fw-semibold fs-5">{courses.length}</span>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Total lessons</small>
            <span className="fw-semibold fs-5">{stats.totalLessons}</span>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Lessons detailed</small>
            <span className="fw-semibold fs-5">
              {stats.totalGenerated}
              <small className="text-muted fw-normal fs-6">/{stats.totalLessons}</small>
            </span>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Est. study time</small>
            <span className="fw-semibold fs-5">~{stats.totalMinutes} min</span>
          </div>
        </div>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="card mb-3">
        <div className="card-body py-2 px-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex flex-wrap align-items-center gap-1">
              {(["all", "beginner", "intermediate", "advanced"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`btn btn-sm rounded-pill text-capitalize ${
                    difficulty === d ? "btn-primary" : "btn-outline-custom"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ width: "14rem" }}
                placeholder="Search courses or sources…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="form-select form-select-sm"
                style={{ width: "10.5rem" }}
                aria-label="Sort courses"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="newest">Newest first</option>
                <option value="lessons">Most lessons</option>
                <option value="shortest">Shortest first</option>
                <option value="alpha">A → Z</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Course Cards */}
      {filtered.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
              No courses match your current filters.
            </p>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {filtered.map((course) => {
            const pct =
              course.lessonCount > 0
                ? Math.round((course.generatedLessonCount / course.lessonCount) * 100)
                : 0;
            return (
              <div className="col-12 col-sm-6 col-lg-4" key={course.id}>
                <div className="card card-hover-minimal h-100 d-flex flex-column">
                  <div className="card-body d-flex flex-column justify-content-between gap-3">
                    <div>
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                        <span
                          className={`badge text-uppercase ${difficultyBadgeClass(course.difficulty)}`}
                          style={{ fontSize: "0.625rem" }}
                        >
                          {course.difficulty}
                        </span>
                        <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                          {new Date(course.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <Link href={`/courses/${course.id}`} className="text-decoration-none text-reset">
                        <h6 className="card-title fw-semibold text-truncate-2 mb-1">{course.title}</h6>
                      </Link>
                      <p className="card-text text-muted text-truncate-2 mb-2" style={{ fontSize: "0.85rem" }}>
                        <InlineText text={course.description} />
                      </p>
                    </div>

                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-1" style={{ fontSize: "0.75rem" }}>
                        <span className="text-muted">
                          <i className="fa-solid fa-book me-1"></i>
                          {course.generatedLessonCount}/{course.lessonCount} lessons detailed
                        </span>
                        <span className="text-muted">~{course.estimatedMinutes} min</span>
                      </div>
                      <div className="progress mb-2" style={{ height: "0.35rem" }}>
                        <div
                          className="progress-bar"
                          role="progressbar"
                          style={{ width: `${pct}%` }}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        ></div>
                      </div>
                      <div className="d-flex align-items-center justify-content-between gap-2 pt-2 border-top">
                        <Link
                          href={`/sources/${course.sourceId}`}
                          className="text-muted text-decoration-none text-truncate"
                          style={{ fontSize: "0.75rem", maxWidth: "55%" }}
                          title={course.sourceTitle ?? "View source"}
                        >
                          <i className={`${sourceIcon(course.sourceType)} me-1`}></i>
                          {course.sourceTitle ?? "Source"}
                        </Link>
                        <div className="d-flex align-items-center gap-1">
                          <Link href={`/courses/${course.id}`} className="btn btn-sm btn-outline-custom">
                            Open
                          </Link>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            title="Delete course"
                            disabled={deletingId === course.id}
                            onClick={() => handleDelete(course)}
                          >
                            {deletingId === course.id ? (
                              <span className="spinner-border spinner-border-sm" role="status"></span>
                            ) : (
                              <i className="fa-solid fa-trash"></i>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
