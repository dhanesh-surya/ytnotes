"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { extendShortNote } from "@/features/short-notes/api";
import { InlineText } from "@/components/ai-text";
import type { ApiShortNote } from "@/lib/dto";

type ViewMode = "points" | "summary" | "mcq";
const EXTEND_COUNTS = [5, 10, 15, 20] as const;

export function ShortNoteViewer({ initialNote }: { initialNote: ApiShortNote }) {
  const [note, setNote] = useState<ApiShortNote>(initialNote);
  const [mode, setMode] = useState<ViewMode>("points");
  const [search, setSearch] = useState("");
  const [extendCount, setExtendCount] = useState<number>(10);
  const [extending, setExtending] = useState(false);
  const [completingAll, setCompletingAll] = useState(false);
  const [picks, setPicks] = useState<Record<string, string>>({});

  const stats = useMemo(() => {
    const topics = note.topics.length;
    const subtopics = note.topics.reduce((s, t) => s + t.subtopics.length, 0);
    const points = note.topics.reduce((s, t) => s + t.keyPoints.length, 0);
    const mcqs = note.topics.reduce((s, t) => s + t.questions.length, 0);
    return { topics, subtopics, points, mcqs };
  }, [note.topics]);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return note.topics
      .map((t, idx) => ({ topic: t, index: idx }))
      .filter(({ topic }) => {
        if (!q) return true;
        return (
          topic.title.toLowerCase().includes(q) ||
          topic.summary.toLowerCase().includes(q) ||
          topic.subtopics.some((s) => s.toLowerCase().includes(q)) ||
          topic.keyPoints.some((k) => k.toLowerCase().includes(q))
        );
      });
  }, [note.topics, search]);

  const mcqScore = useMemo(() => {
    let answered = 0;
    let correct = 0;
    note.topics.forEach((t, ti) => {
      t.questions.forEach((q, qi) => {
        const pick = picks[`${ti}:${qi}`];
        if (pick !== undefined) {
          answered++;
          if (pick === q.correctAnswer) correct++;
        }
      });
    });
    return { answered, correct };
  }, [note.topics, picks]);

  async function handleExtend() {
    if (extending || completingAll) return;
    setExtending(true);
    try {
      const res = await extendShortNote(note.id, extendCount);
      setNote(res.shortNote);
      if (res.addedCount > 0) {
        toast.success(`Added ${res.addedCount} more topic${res.addedCount === 1 ? "" : "s"}`);
      } else {
        toast.info("All major topics from this source appear to be covered.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load more topics");
    } finally {
      setExtending(false);
    }
  }

  async function handleCompleteAll() {
    if (extending || completingAll) return;
    setCompletingAll(true);
    let totalAdded = 0;
    try {
      let keepGoing = true;
      for (let i = 0; i < 5 && keepGoing; i++) {
        const res = await extendShortNote(note.id, 20);
        setNote(res.shortNote);
        totalAdded += res.addedCount;
        if (!res.shortNote.hasMore || res.addedCount === 0) {
          keepGoing = false;
        }
      }
      if (totalAdded > 0) {
        toast.success(`Added ${totalAdded} topics across the remaining material`);
      } else {
        toast.info("All major topics from this source are already covered.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete remaining topics");
    } finally {
      setCompletingAll(false);
    }
  }

  function exportMarkdown() {
    const md = [
      `# ${note.title}`,
      note.overview ? `\n${note.overview}\n` : "",
      ...note.topics.map((t, i) => {
        const lines = [
          `## ${i + 1}. ${t.title}${t.sourceRef ? ` (${t.sourceRef})` : ""}`,
          t.subtopics.length ? `**Subtopics:** ${t.subtopics.join(", ")}` : "",
          `\n${t.summary}\n`,
          t.keyPoints.length ? `**Key Points:**\n${t.keyPoints.map((k) => `- ${k}`).join("\n")}` : "",
          t.questions.length
            ? `\n**Practice Questions:**\n${t.questions
                .map(
                  (q, qi) =>
                    `${qi + 1}. ${q.question}\n   - Answer: **${q.correctAnswer}**${q.explanation ? ` — ${q.explanation}` : ""}`
                )
                .join("\n")}`
            : "",
        ];
        return lines.filter(Boolean).join("\n");
      }),
    ].join("\n\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-short-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="content-section">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <Link href="/short-notes" className="btn btn-link btn-sm text-decoration-none p-0">
          <i className="fa-solid fa-arrow-left me-1"></i> Short Notes
        </Link>
        <div className="d-flex flex-wrap gap-2">
          <Link href={`/sources/${note.sourceId}`} className="btn btn-sm btn-outline-custom">
            <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> Open source
          </Link>
          <button type="button" className="btn btn-sm btn-outline-custom" onClick={exportMarkdown}>
            <i className="fa-solid fa-download me-1"></i> Export .md
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="mb-4">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span className="badge bg-primary bg-opacity-10 text-primary">Short Notes</span>
          <span className="badge bg-outline-secondary text-uppercase">{note.language}</span>
          {note.sourceTitle && (
            <span className="text-muted" style={{ fontSize: "0.8125rem" }}>
              <i className="fa-solid fa-layer-group me-1"></i>
              {note.sourceTitle}
            </span>
          )}
        </div>
        <h1 className="fw-semibold">{note.title}</h1>
        {note.overview && (
          <p className="text-muted mb-3">
            <InlineText text={note.overview} />
          </p>
        )}

        {/* Stats Strip */}
        <div className="row g-2 mb-3">
          <div className="col-6 col-sm-3">
            <div className="border rounded-3 p-2 px-3 bg-body">
              <small className="text-muted d-block">Topics covered</small>
              <span className="fw-semibold fs-5">{stats.topics}</span>
            </div>
          </div>
          <div className="col-6 col-sm-3">
            <div className="border rounded-3 p-2 px-3 bg-body">
              <small className="text-muted d-block">Subtopics</small>
              <span className="fw-semibold fs-5">{stats.subtopics}</span>
            </div>
          </div>
          <div className="col-6 col-sm-3">
            <div className="border rounded-3 p-2 px-3 bg-body">
              <small className="text-muted d-block">Key points</small>
              <span className="fw-semibold fs-5">{stats.points}</span>
            </div>
          </div>
          <div className="col-6 col-sm-3">
            <div className="border rounded-3 p-2 px-3 bg-body">
              <small className="text-muted d-block">Topic MCQs</small>
              <span className="fw-semibold fs-5">{stats.mcqs}</span>
            </div>
          </div>
        </div>
      </div>

      {/* View Mode & Search Bar */}
      <div className="card mb-4">
        <div className="card-body py-2 px-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex flex-wrap gap-1" role="tablist" aria-label="View mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "points"}
                onClick={() => setMode("points")}
                className={`btn btn-sm rounded-pill ${mode === "points" ? "btn-primary" : "btn-outline-custom"}`}
              >
                <i className="fa-solid fa-list-ul me-1"></i> Points &amp; Topics
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "summary"}
                onClick={() => setMode("summary")}
                className={`btn btn-sm rounded-pill ${mode === "summary" ? "btn-primary" : "btn-outline-custom"}`}
              >
                <i className="fa-solid fa-align-left me-1"></i> Summary
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "mcq"}
                onClick={() => setMode("mcq")}
                className={`btn btn-sm rounded-pill ${mode === "mcq" ? "btn-primary" : "btn-outline-custom"}`}
              >
                <i className="fa-solid fa-list-check me-1"></i> MCQ Practice ({stats.mcqs})
              </button>
            </div>
            <div className="d-flex align-items-center gap-2">
              {mode === "mcq" && mcqScore.answered > 0 && (
                <span className="badge bg-success bg-opacity-10 text-success">
                  Score: {mcqScore.correct}/{mcqScore.answered}
                </span>
              )}
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ width: "14rem" }}
                placeholder="Filter topics…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Topics Content */}
      {filteredTopics.length === 0 ? (
        <div className="card mb-4">
          <div className="card-body">
            <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
              No topics match &ldquo;{search}&rdquo;.
            </p>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3 mb-4">
          {filteredTopics.map(({ topic, index }) => (
            <div key={index} className="card card-hover-minimal">
              <div className="card-body">
                {/* Topic Header */}
                <div className="d-flex align-items-start gap-2 mb-2">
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
                    {index + 1}
                  </span>
                  <div className="flex-grow-1">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                      <h5 className="card-title fw-semibold mb-0" style={{ fontSize: "1.05rem" }}>
                        <InlineText text={topic.title} />
                      </h5>
                      {topic.sourceRef && (
                        <span
                          className="badge bg-outline-secondary"
                          style={{ fontFamily: "monospace", fontSize: "0.7rem" }}
                        >
                          {topic.sourceRef}
                        </span>
                      )}
                    </div>
                    {topic.subtopics.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        {topic.subtopics.map((sub, si) => (
                          <span
                            key={si}
                            className="badge bg-body-secondary text-body fw-normal"
                            style={{ fontSize: "0.75rem" }}
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Mode: Summary */}
                {mode === "summary" && (
                  <p className="mb-0 mt-2" style={{ fontSize: "0.9375rem", lineHeight: "1.65" }}>
                    <InlineText text={topic.summary} />
                  </p>
                )}

                {/* Mode: Points & Topics */}
                {mode === "points" && (
                  <div className="mt-2">
                    <p className="text-muted mb-2" style={{ fontSize: "0.9rem", lineHeight: "1.6" }}>
                      <InlineText text={topic.summary} />
                    </p>
                    {topic.keyPoints.length > 0 && (
                      <ul className="list-unstyled d-flex flex-column gap-1 mb-0 ps-1">
                        {topic.keyPoints.map((kp, ki) => (
                          <li
                            key={ki}
                            className="d-flex align-items-start gap-2"
                            style={{ fontSize: "0.9rem", lineHeight: "1.55" }}
                          >
                            <i
                              className="fa-solid fa-circle mt-2 flex-shrink-0"
                              style={{ color: "var(--brand-600)", fontSize: "0.4rem" }}
                            ></i>
                            <span>
                              <InlineText text={kp} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Mode: MCQ Practice */}
                {mode === "mcq" && (
                  <div className="mt-3 d-flex flex-column gap-3">
                    {topic.questions.length === 0 ? (
                      <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                        No questions generated for this topic.
                      </p>
                    ) : (
                      topic.questions.map((q, qi) => {
                        const key = `${index}:${qi}`;
                        const pick = picks[key];
                        const answered = pick !== undefined;
                        const correct = pick === q.correctAnswer;
                        return (
                          <div key={qi} className="border rounded-3 p-3 bg-body-tertiary bg-opacity-25">
                            <p className="fw-semibold d-flex align-items-start gap-2 mb-2" style={{ fontSize: "0.9rem" }}>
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
                              <span>
                                <InlineText text={q.question} />
                              </span>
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
                                    className={`btn btn-sm ${cls}`}
                                    style={{ opacity: answered && !isCorrectOpt && !isPicked ? 0.5 : 1 }}
                                    onClick={() => setPicks((prev) => ({ ...prev, [key]: opt }))}
                                  >
                                    <InlineText text={opt} />
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <div
                                className="mt-2 p-2 px-3 rounded-3"
                                style={{
                                  backgroundColor: correct ? "rgba(25, 135, 84, 0.08)" : "rgba(220, 53, 69, 0.08)",
                                }}
                              >
                                <p className="fw-medium mb-1" style={{ fontSize: "0.85rem" }}>
                                  {correct ? "✓ Correct!" : "✗ Incorrect"}
                                </p>
                                {q.explanation && (
                                  <p className="text-muted mb-0" style={{ fontSize: "0.85rem" }}>
                                    <InlineText text={q.explanation} />
                                  </p>
                                )}
                                {!correct && (
                                  <p className="text-success mb-0 mt-1" style={{ fontSize: "0.85rem" }}>
                                    <strong>Answer:</strong> <InlineText text={q.correctAnswer} />
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Extend / Load More Topics */}
      <div className="card border-primary border-opacity-25">
        <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h6 className="card-title fw-semibold mb-1 d-flex align-items-center gap-2">
              <i className="fa-solid fa-layer-group text-primary"></i>
              Extend Short Notes ({note.topics.length} topics covered)
            </h6>
            <p className="card-text text-muted mb-0" style={{ fontSize: "0.875rem" }}>
              {note.hasMore
                ? "More topics are available in this source — load the next batch of topics, points, and MCQs."
                : "Want deeper coverage? You can still scan for any additional uncovered topics."}
            </p>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="d-flex gap-1">
              {EXTEND_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-sm rounded-pill ${extendCount === n ? "btn-primary" : "btn-outline-custom"}`}
                  onClick={() => setExtendCount(n)}
                >
                  +{n}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={extending || completingAll}
              onClick={handleExtend}
            >
              {extending ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Extending…
                </>
              ) : (
                <>
                  <i className="fa-solid fa-plus me-1"></i> Load {extendCount} more topics
                </>
              )}
            </button>
            {note.hasMore && (
              <button
                type="button"
                className="btn btn-outline-custom btn-sm"
                disabled={extending || completingAll}
                onClick={handleCompleteAll}
              >
                {completingAll ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Covering all…
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-wand-magic-sparkles me-1"></i> Complete all remaining
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
