"use client";

import { useState } from "react";
import { toast } from "sonner";
import { generateLessonContent } from "@/features/courses/api";
import { addLessonBookmark, removeLessonBookmark } from "@/features/lesson-bookmarks/api";
import { InlineText, AiText } from "@/components/ai-text";
import type { CourseLessonDto, LessonContentDto, LessonFormatDto } from "@/lib/dto";

type GenLang = "en" | "hi";

/**
 * A lesson only counts as "generated" when the payload for its chosen format
 * actually has data — MCQ content without questions (e.g. saved before the
 * schema had a questions field) must fall back to the generate CTA.
 */
function contentReady(c: LessonContentDto | null | undefined): boolean {
  if (!c) return false;
  if (c.format === "mcq") return (c.questions?.length ?? 0) > 0;
  return (c.sections?.length ?? 0) > 0;
}

interface Draft {
  format: LessonFormatDto;
  words: number;
  questionCount: number;
  language: GenLang;
}

const DEFAULT_DRAFT: Draft = { format: "points", words: 400, questionCount: 8, language: "en" };
const WORD_OPTIONS = [150, 300, 500, 800];
const QUESTION_OPTIONS = [3, 5, 8, 10, 15];

function draftFromContent(c: LessonContentDto | null | undefined): Draft {
  if (!c) return { ...DEFAULT_DRAFT };
  const language: GenLang = c.language === "hi" ? "hi" : "en";
  if (c.format === "mcq") {
    return {
      format: "mcq",
      words: DEFAULT_DRAFT.words,
      questionCount: QUESTION_OPTIONS.includes(c.wordLimit) ? c.wordLimit : 8,
      language,
    };
  }
  return {
    format: c.format === "points" ? "points" : "paragraph",
    words: WORD_OPTIONS.includes(c.wordLimit) ? c.wordLimit : 400,
    questionCount: DEFAULT_DRAFT.questionCount,
    language,
  };
}

function pointsLines(body: string): string[] {
  const lines = body
    .split(/\r?\n/)
    .flatMap((l) => {
      const t = l.trim();
      if (!t) return [];
      if (!/^[-•*]\s/.test(t) && /\s[-•]\s/.test(t) && !/[.!?]\s[-•]\s/.test(t)) {
        return t.split(/\s+[-•]\s+/);
      }
      return [t];
    })
    .map((x) => x.replace(/^\s*[-•*]\s*/, "").replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
  return lines;
}

interface LessonListProps {
  courseId: string;
  courseTitle: string;
  lessons: CourseLessonDto[];
  initialBookmarks: Record<number, string>;
}

export function LessonList({ courseId, courseTitle, lessons, initialBookmarks }: LessonListProps) {
  const [items, setItems] = useState<CourseLessonDto[]>(lessons);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<Set<number>>(new Set());
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [optsFor, setOptsFor] = useState<Record<number, Draft | undefined>>({});
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [bookmarks, setBookmarks] = useState<Record<number, string>>(initialBookmarks);

  async function generate(index: number, draft: Draft) {
    setBusy((prev) => new Set(prev).add(index));
    setFailed((prev) => {
      const next = new Set(prev);
      next.delete(index);
      return next;
    });
    try {
      const res = await generateLessonContent(courseId, index, {
        format: draft.format,
        words: draft.words,
        questionCount: draft.questionCount,
        language: draft.language,
      });
      setItems((prev) => prev.map((l, i) => (i === index ? res.lesson : l)));
      setPicks((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (k.startsWith(`${index}:`)) delete next[k];
        }
        return next;
      });
      setOptsFor((prev) => ({ ...prev, [index]: undefined }));
      toast.success(
        draft.format === "mcq"
          ? "Practice questions generated"
          : "Lesson details generated"
      );
    } catch (err) {
      setFailed((prev) => new Set(prev).add(index));
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setBusy((prev) => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }
  }

  function toggle(index: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function openOptions(index: number) {
    setOptsFor((prev) => ({ ...prev, [index]: draftFromContent(items[index].content) }));
  }

  function closeOptions(index: number) {
    setOptsFor((prev) => ({ ...prev, [index]: undefined }));
  }

  function patchDraft(index: number, patch: Partial<Draft>) {
    setOptsFor((prev) => ({
      ...prev,
      [index]: { ...(prev[index] ?? DEFAULT_DRAFT), ...patch },
    }));
  }

  async function toggleBookmark(index: number) {
    const docId = bookmarks[index];
    if (docId) {
      try {
        await removeLessonBookmark(docId);
        setBookmarks((prev) => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
        toast.success("Bookmark removed");
      } catch {
        toast.error("Could not remove bookmark");
      }
    } else {
      try {
        const res = await addLessonBookmark({
          courseId,
          lessonIndex: index,
          courseTitle,
          lessonTitle: items[index].title,
        });
        setBookmarks((prev) => ({ ...prev, [index]: res.bookmark.id }));
        toast.success("Lesson bookmarked");
      } catch {
        toast.error("Could not bookmark lesson");
      }
    }
  }

  function renderContent(i: number, c: LessonContentDto) {
    if (c.format === "mcq") {
      return (
        <div className="mb-3">
          {c.introduction && (
            <h6 className="fw-semibold mb-3" style={{ fontSize: "0.95rem" }}>
              <InlineText text={c.introduction} />
            </h6>
          )}
          {c.questions.map((q, qi) => {
            const key = `${i}:${qi}`;
            const pick = picks[key];
            const answered = pick !== undefined;
            const correct = pick === q.correctAnswer;
            return (
              <div key={qi} className="card mb-3">
                <div className="card-body">
                  <p className="fw-semibold d-flex align-items-start gap-2 mb-3" style={{ fontSize: "0.9rem" }}>
                    <span
                      className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 fw-semibold"
                      style={{
                        width: "1.375rem",
                        height: "1.375rem",
                        fontSize: "0.7rem",
                        lineHeight: 1,
                        background: "rgb(var(--brand-rgb) / 0.1)",
                        color: "var(--brand-600)",
                      }}
                    >
                      {qi + 1}
                    </span>
                    <span><InlineText text={q.question} /></span>
                  </p>
                  <div className="d-flex flex-column flex-sm-row flex-sm-wrap gap-2">
                    {q.options.map((opt) => {
                      const isCorrectOpt = opt === q.correctAnswer;
                      const isPicked = pick === opt;
                      let cls = "btn-outline-custom";
                      if (answered) {
                        if (isCorrectOpt) cls = "btn-success";
                        else if (isPicked) cls = "btn-danger";
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={answered}
                          className={`btn btn-sm option-btn ${cls}`}
                          style={{ opacity: answered && !isCorrectOpt && !isPicked ? 0.5 : 1 }}
                          onClick={() => {
                            if (pick) return;
                            setPicks((prev) => ({ ...prev, [key]: opt }));
                          }}
                        >
                          <InlineText text={opt} />
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div
                      className="mt-3 p-3 rounded-3 fade-in"
                      style={{
                        backgroundColor: correct ? "rgba(25, 135, 84, 0.08)" : "rgba(220, 53, 69, 0.08)",
                      }}
                    >
                      <p className="fw-medium mb-1" style={{ fontSize: "0.875rem" }}>
                        {correct ? "✓ Correct!" : "✗ Incorrect"}
                      </p>
                      {q.explanation && (
                        <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                          <InlineText text={q.explanation} />
                        </p>
                      )}
                      {!correct && (
                        <p className="text-success mb-0 mt-1" style={{ fontSize: "0.875rem" }}>
                          <strong>Correct answer:</strong> <InlineText text={q.correctAnswer} />
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    const isPoints = c.format === "points";
    return (
      <div className="mb-3">
        {c.introduction && (
          <p style={{ fontSize: "0.9375rem", lineHeight: "1.7", whiteSpace: "pre-wrap" }}>
            <InlineText text={c.introduction} />
          </p>
        )}
        {c.sections.map((s, j) => {
          const lines = isPoints ? pointsLines(s.body) : [];
          return (
            <div key={j} className="mb-4">
              <h6
                className="fw-semibold mb-2 d-flex align-items-center gap-2"
                style={{ fontSize: "0.95rem" }}
              >
                <span
                  style={{
                    width: "4px",
                    height: "1.125rem",
                    borderRadius: "999px",
                    background:
                      "linear-gradient(180deg, var(--brand-grad-a), var(--brand-grad-b))",
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                ></span>
                <InlineText text={s.heading} />
              </h6>
              {isPoints ? (
                <ul className="list-unstyled mb-0 ps-1">
                  {lines.map((t, k) => (
                    <li key={k} className="d-flex align-items-start gap-2 mb-1" style={{ fontSize: "0.9375rem", lineHeight: "1.6" }}>
                      <i
                        className="fa-solid fa-circle mt-1 flex-shrink-0"
                        style={{ color: "var(--brand-600)", fontSize: "1.25rem", lineHeight: "0.8" }}
                      ></i>
                      <span><InlineText text={t} /></span>
                    </li>
                  ))}
                </ul>
              ) : (
                <AiText text={s.body} style={{ fontSize: "0.9375rem", lineHeight: "1.8" }} />
              )}
            </div>
          );
        })}
        {c.keyTakeaways.length > 0 && (
          <div className="p-3 rounded-3" style={{ background: "rgb(var(--brand-rgb) / 0.06)" }}>
            <p className="fw-semibold mb-2 d-flex align-items-center gap-2" style={{ fontSize: "0.875rem" }}>
              <i className="fa-regular fa-lightbulb" style={{ color: "var(--brand-600)" }}></i>
              Key takeaways
            </p>
            <ul className="mb-0 ps-4">
              {c.keyTakeaways.map((k, j) => (
                <li key={j} style={{ fontSize: "0.875rem", lineHeight: "1.7" }}>
                  <InlineText text={k} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-3">
      {items.map((lesson, i) => {
        const open = expanded.has(i);
        const generating = busy.has(i);
        const bookmarked = !!bookmarks[i];
        const draft = optsFor[i];
        const c = lesson.content;
        const ready = contentReady(c);
        const metaBadge = c
          ? c.format === "mcq"
            ? `MCQ · ${c.questions.length} questions · ${c.language === "hi" ? "हिन्दी" : "EN"}`
            : `${c.format === "points" ? "In points" : "Paragraph"} · ~${c.wordLimit} words · ${c.language === "hi" ? "हिन्दी" : "EN"}`
          : null;

        return (
          <div key={i} className="card card-hover-minimal">
            <div className="card-body">
              {/* Clickable header */}
              <div
                className="d-flex align-items-start gap-2 flex-wrap"
                style={{ cursor: "pointer" }}
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => toggle(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggle(i);
                  }
                }}
              >
                <span
                  className="d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold flex-shrink-0"
                  style={{
                    width: "1.75rem",
                    height: "1.75rem",
                    fontSize: "0.8125rem",
                    lineHeight: 1,
                    background: "rgb(var(--brand-rgb) / 0.1)",
                    color: "var(--brand-600)",
                  }}
                >
                  {i + 1}
                </span>
                <div className="flex-grow-1" style={{ minWidth: "10rem" }}>
                  <h6 className="fw-semibold mb-0">{lesson.title}</h6>
                  {!open && (
                    <p className="text-muted mb-0 text-truncate-1" style={{ fontSize: "0.8125rem" }}>
                      <InlineText text={lesson.summary} />
                    </p>
                  )}
                </div>
                <div className="d-flex align-items-center gap-2 ms-auto">
                  {ready && (
                    <span className="badge bg-outline-secondary d-none d-sm-inline-flex" style={{ fontSize: "0.625rem" }}>
                      <i className="fa-regular fa-circle-check me-1"></i>
                      ready
                    </span>
                  )}
                  <button
                    type="button"
                    className={`btn btn-sm border-0 p-1 ${bookmarked ? "text-warning" : "text-muted"}`}
                    title={bookmarked ? "Remove bookmark" : "Bookmark this lesson"}
                    aria-label="Toggle bookmark"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleBookmark(i);
                    }}
                  >
                    <i
                      className={`bi ${bookmarked ? "fa-solid fa-bookmark" : "fa-regular fa-bookmark"}`}
                      style={{ fontSize: "1.05rem" }}
                    ></i>
                  </button>
                  <i
                    className={`fa-solid fa-chevron-down text-muted`}
                    style={{
                      fontSize: "0.875rem",
                      transform: open ? "rotate(180deg)" : "none",
                      transition: "transform 0.2s ease",
                      marginTop: "0.35rem",
                    }}
                  ></i>
                </div>
              </div>

              {/* Expanded body */}
              {open && (
                <div className="mt-3 pt-3 border-top fade-in">
                  {lesson.objectives.length > 0 && (
                    <div className="mb-3">
                      <small className="fw-medium text-muted d-block mb-1">Learning objectives</small>
                      <ul className="list-unstyled mb-0">
                        {lesson.objectives.map((obj, j) => (
                          <li
                            key={j}
                            className="d-flex align-items-start gap-2 mb-1"
                            style={{ fontSize: "0.875rem" }}
                          >
                            <i
                              className="fa-regular fa-circle-check mt-1 flex-shrink-0"
                              style={{ fontSize: "0.75rem", color: "var(--brand-600)" }}
                            ></i>
                            <span><InlineText text={obj} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {lesson.sourceRef && (
                    <p className="text-muted mb-3" style={{ fontSize: "0.75rem" }}>
                      <i className="fa-solid fa-link me-1"></i>
                      {lesson.sourceRef}
                    </p>
                  )}

                  {/* Options form ("More details") */}
                  {draft && !generating && (
                    <div className="border rounded-3 p-3 mb-3 fade-in" style={{ background: "rgb(var(--brand-rgb) / 0.03)" }}>
                      <p className="fw-semibold mb-2" style={{ fontSize: "0.875rem" }}>
                        <i className="fa-solid fa-sliders me-1"></i>
                        Generate details
                      </p>

                      <div className="mb-2">
                        <small className="text-muted d-block mb-1">Show as</small>
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${draft.format === "points" ? "btn-primary" : "btn-outline-custom"}`}
                            onClick={() => patchDraft(i, { format: "points" })}
                          >
                            <i className="fa-solid fa-list-ul me-1"></i>In points
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${draft.format === "paragraph" ? "btn-primary" : "btn-outline-custom"}`}
                            onClick={() => patchDraft(i, { format: "paragraph" })}
                          >
                            <i className="fa-solid fa-paragraph me-1"></i>In paragraph
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${draft.format === "mcq" ? "btn-primary" : "btn-outline-custom"}`}
                            onClick={() => patchDraft(i, { format: "mcq" })}
                          >
                            <i className="fa-solid fa-circle-question me-1"></i>MCQ
                          </button>
                        </div>
                      </div>

                      {draft.format === "mcq" ? (
                        <div className="mb-2">
                          <small className="text-muted d-block mb-1">Number of questions</small>
                          <div className="d-flex flex-wrap gap-2">
                            {QUESTION_OPTIONS.map((n) => (
                              <button
                                key={n}
                                type="button"
                                className={`btn btn-sm rounded-pill ${draft.questionCount === n ? "btn-primary" : "btn-outline-custom"}`}
                                onClick={() => patchDraft(i, { questionCount: n })}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="mb-2">
                          <small className="text-muted d-block mb-1">Word limit</small>
                          <div className="d-flex flex-wrap gap-2">
                            {WORD_OPTIONS.map((n) => (
                              <button
                                key={n}
                                type="button"
                                className={`btn btn-sm rounded-pill ${draft.words === n ? "btn-primary" : "btn-outline-custom"}`}
                                onClick={() => patchDraft(i, { words: n })}
                              >
                                {n} words
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="mb-3">
                        <small className="text-muted d-block mb-1">Language</small>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${draft.language === "en" ? "btn-primary" : "btn-outline-custom"}`}
                            onClick={() => patchDraft(i, { language: "en" })}
                          >
                            English
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${draft.language === "hi" ? "btn-primary" : "btn-outline-custom"}`}
                            onClick={() => patchDraft(i, { language: "hi" })}
                          >
                            हिन्दी
                          </button>
                        </div>
                      </div>

                      <div className="d-flex gap-2">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => generate(i, draft)}>
                          <i className="fa-solid fa-wand-magic-sparkles me-1"></i>
                          {c ? "Regenerate" : "Generate"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-custom btn-sm"
                          onClick={() => closeOptions(i)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {generating && (
                    <div className="text-center py-4">
                      <div
                        className="spinner-border spinner-border-sm"
                        role="status"
                        style={{ color: "var(--brand-600)" }}
                      ></div>
                      <p className="text-muted mt-2 mb-0" style={{ fontSize: "0.875rem" }}>
                        {draft?.format === "mcq"
                          ? "Generating practice questions…"
                          : "Generating detailed lesson content…"}
                      </p>
                    </div>
                  )}

                  {!generating && !draft && failed.has(i) && (
                    <div className="d-flex flex-column align-items-start gap-2 p-3 rounded-3 border border-danger mb-3">
                      <p className="text-danger mb-0" style={{ fontSize: "0.875rem" }}>
                        <i className="fa-solid fa-circle-exclamation me-1"></i>
                        Could not generate this lesson. Adjust the options and try again.
                      </p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => openOptions(i)}>
                        <i className="fa-solid fa-rotate me-1"></i> Try again
                      </button>
                    </div>
                  )}

                  {!generating && !draft && c && ready && (
                    <>
                      {renderContent(i, c)}
                      <div className="d-flex align-items-center flex-wrap gap-2 pt-1">
                        <span className="badge bg-outline-secondary" style={{ fontSize: "0.625rem" }}>
                          {metaBadge}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-custom"
                          onClick={() => openOptions(i)}
                        >
                          <i className="fa-solid fa-pen-to-square me-1"></i>
                          Modify
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-custom"
                          onClick={() => generate(i, draftFromContent(c))}
                        >
                          <i className="fa-solid fa-rotate me-1"></i>
                          Regenerate
                        </button>
                        <span className="text-muted" style={{ fontSize: "0.6875rem" }}>
                          AI-generated from your source — verify against the material. ({c.provider})
                        </span>
                      </div>
                    </>
                  )}

                  {/* CTA when nothing usable was generated yet */}
                  {!generating && !draft && !ready && !failed.has(i) && (
                    <div className="text-center py-3">
                      <p className="text-muted mb-2" style={{ fontSize: "0.875rem" }}>
                        Turn this lesson into detailed study material — points, paragraphs or practice MCQs.
                      </p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => openOptions(i)}>
                        <i className="fa-solid fa-wand-magic-sparkles me-1"></i>
                        More details
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
