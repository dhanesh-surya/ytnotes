"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listSavedQuestions, deleteSavedQuestion } from "@/features/saved-questions/api";
import { listLessonBookmarks, removeLessonBookmark } from "@/features/lesson-bookmarks/api";
import { InlineText } from "@/components/ai-text";

const PRESET_LABELS = ["important", "review", "exam", "difficult"];
type Tab = "questions" | "lessons";

export default function SavedPage() {
  const [tab, setTab] = useState<Tab>("questions");
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const qc = useQueryClient();

  const questionsQuery = useQuery({
    queryKey: ["saved-questions", activeLabel],
    queryFn: () => listSavedQuestions(activeLabel ?? undefined),
  });

  const bookmarksQuery = useQuery({
    queryKey: ["lesson-bookmarks"],
    queryFn: () => listLessonBookmarks(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSavedQuestion(id),
    onSuccess: () => {
      toast.success("Question removed");
      qc.invalidateQueries({ queryKey: ["saved-questions"] });
    },
    onError: () => toast.error("Failed to remove question"),
  });

  const removeBookmarkMutation = useMutation({
    mutationFn: (id: string) => removeLessonBookmark(id),
    onSuccess: () => {
      toast.success("Bookmark removed");
      qc.invalidateQueries({ queryKey: ["lesson-bookmarks"] });
    },
    onError: () => toast.error("Failed to remove bookmark"),
  });

  const questions = questionsQuery.data?.items ?? [];
  const bookmarks = bookmarksQuery.data?.items ?? [];
  const allLabels = [...new Set(questions.flatMap((q) => q.labels))];

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1>
          <i className="fa-solid fa-bookmark text-warning me-2"></i>
          Saved
        </h1>
        <p className="text-muted mb-0">All the content you&rsquo;ve saved — quiz questions and bookmarked lessons.</p>
      </div>

      <div className="d-flex gap-2 mb-4" role="tablist" aria-label="Saved content">
        <button
          role="tab"
          aria-selected={tab === "questions"}
          onClick={() => setTab("questions")}
          className={`btn rounded-pill ${tab === "questions" ? "btn-primary" : "btn-outline-custom"}`}
        >
          <i className="fa-solid fa-circle-question me-2"></i>Questions
          <span className="badge bg-light text-dark ms-2" style={{ fontSize: "0.625rem" }}>
            {questionsQuery.data?.total ?? questions.length}
          </span>
        </button>
        <button
          role="tab"
          aria-selected={tab === "lessons"}
          onClick={() => setTab("lessons")}
          className={`btn rounded-pill ${tab === "lessons" ? "btn-primary" : "btn-outline-custom"}`}
        >
          <i className="fa-regular fa-bookmark me-2"></i>Lessons
          <span className="badge bg-light text-dark ms-2" style={{ fontSize: "0.625rem" }}>
            {bookmarks.length}
          </span>
        </button>
      </div>

      {tab === "questions" && (
        <>
          {/* Label Filters */}
          <div className="mb-4">
            <div className="d-flex flex-wrap gap-2">
              <button
                className={`btn btn-sm rounded-pill ${!activeLabel ? "btn-primary" : "btn-outline-custom"}`}
                onClick={() => setActiveLabel(null)}
              >
                All
              </button>
              {PRESET_LABELS.map((l) => (
                <button
                  key={l}
                  className={`btn btn-sm rounded-pill ${activeLabel === l ? "btn-primary" : "btn-outline-custom"}`}
                  onClick={() => setActiveLabel(activeLabel === l ? null : l)}
                >
                  {l}
                </button>
              ))}
              {allLabels
                .filter((l) => !PRESET_LABELS.includes(l))
                .map((l) => (
                  <button
                    key={l}
                    className={`btn btn-sm rounded-pill ${activeLabel === l ? "btn-primary" : "btn-outline-custom"}`}
                    onClick={() => setActiveLabel(activeLabel === l ? null : l)}
                  >
                    {l}
                  </button>
                ))}
            </div>
          </div>

          {questionsQuery.isPending ? (
            <div className="placeholder-glow">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card mb-3">
                  <div className="card-body">
                    <div className="placeholder col-8 mb-2"></div>
                    <div className="placeholder col-12 mb-2"></div>
                    <div className="placeholder col-6"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : questions.length === 0 ? (
            <div className="card">
              <div className="card-body text-center py-5">
                <i className="fa-solid fa-circle-question text-muted" style={{ fontSize: "3rem" }}></i>
                <h5 className="fw-semibold mt-3">No saved questions yet</h5>
                <p className="text-muted mb-0">Save questions from quizzes to review them later.</p>
              </div>
            </div>
          ) : (
            <div>
              {questions.map((q) => (
                <div key={q.id} className="card mb-3">
                  <div className="card-body">
                    <div className="d-flex align-items-start justify-content-between gap-3">
                      <div className="flex-grow-1">
                        <p className="fw-semibold mb-2"><InlineText text={q.question} /></p>

                        <div className="d-flex flex-wrap gap-2 mb-2">
                          {q.options.map((opt) => (
                            <span
                              key={opt}
                              className={`badge ${opt === q.correctAnswer ? "bg-success" : "bg-light text-dark"}`}
                              style={{ fontSize: "0.75rem", fontWeight: "normal" }}
                            >
                              <InlineText text={opt} />
                              {opt === q.correctAnswer && <i className="fa-solid fa-circle-check ms-1"></i>}
                            </span>
                          ))}
                        </div>

                        <button
                          className="btn btn-link btn-sm p-0 text-decoration-none"
                          onClick={() => setExpandedId(expandedId === q.id ? null : q.id)}
                        >
                          <i
                            className={`bi ${expandedId === q.id ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down"} me-1`}
                          ></i>
                          {expandedId === q.id ? "Hide" : "Show"} explanation
                        </button>

                        {expandedId === q.id && q.explanation && (
                          <div className="mt-2 p-3 bg-light rounded-3 fade-in">
                            <p className="mb-0 text-muted" style={{ fontSize: "0.875rem" }}>
                              <InlineText text={q.explanation} />
                            </p>
                          </div>
                        )}

                        {q.labels.length > 0 && (
                          <div className="d-flex gap-1 mt-2">
                            {q.labels.map((l) => (
                              <span key={l} className="badge bg-outline-secondary" style={{ fontSize: "0.625rem" }}>
                                {l}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => deleteMutation.mutate(q.id)}
                        disabled={deleteMutation.isPending}
                        title="Remove from saved"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "lessons" && (
        <>
          {bookmarksQuery.isPending ? (
            <div className="placeholder-glow">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card mb-3">
                  <div className="card-body">
                    <div className="placeholder col-8 mb-2"></div>
                    <div className="placeholder col-5"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : bookmarks.length === 0 ? (
            <div className="card">
              <div className="card-body text-center py-5">
                <i className="fa-regular fa-bookmark text-muted" style={{ fontSize: "3rem" }}></i>
                <h5 className="fw-semibold mt-3">No bookmarked lessons yet</h5>
                <p className="text-muted mb-0">
                  Tap the bookmark icon on any lesson in a course to save it here for quick revision.
                </p>
              </div>
            </div>
          ) : (
            <div>
              {bookmarks.map((b) => (
                <div key={b.id} className="card mb-3">
                  <div className="card-body">
                    <div className="d-flex align-items-start justify-content-between gap-3">
                      <div className="flex-grow-1">
                        <p className="fw-semibold mb-1">{b.lessonTitle}</p>
                        <Link
                          href={`/courses/${b.courseId}`}
                          className="text-muted text-decoration-none"
                          style={{ fontSize: "0.8125rem" }}
                        >
                          <i className="fa-solid fa-layer-group me-1"></i>
                          {b.courseTitle}
                        </Link>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <Link
                          href={`/courses/${b.courseId}`}
                          className="btn btn-sm btn-outline-custom"
                          title="Open course"
                        >
                          <i className="fa-solid fa-arrow-up-right-from-square me-1"></i>Open
                        </Link>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => removeBookmarkMutation.mutate(b.id)}
                          disabled={removeBookmarkMutation.isPending}
                          title="Remove bookmark"
                        >
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
