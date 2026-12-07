"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { getSource, listSources } from "@/features/sources/api";
import { createShortNote, deleteShortNote } from "@/features/short-notes/api";
import { stageLabel } from "@/components/status-badge";
import type { ApiShortNote } from "@/lib/dto";

const INITIAL_TOPIC_COUNTS = [10, 15, 20] as const;

export function ShortNotesBrowser({
  initialNotes,
  pendingSourceId,
  pendingLanguage = "en",
}: {
  initialNotes: ApiShortNote[];
  pendingSourceId?: string;
  pendingLanguage?: "en" | "hi";
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<ApiShortNote[]>(initialNotes);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [coverage, setCoverage] = useState<"all" | "batch">("all");
  const [topicCount, setTopicCount] = useState<number>(10);
  const [language, setLanguage] = useState<"en" | "hi">(pendingLanguage);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [autoGenerating, setAutoGenerating] = useState(false);
  const triggeredPending = useRef(false);

  const pendingQuery = useQuery({
    queryKey: ["pending-short-note-source", pendingSourceId],
    queryFn: () => getSource(pendingSourceId!).then((r) => r.source),
    enabled: Boolean(pendingSourceId),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "ready" || s === "failed" ? false : 2000;
    },
  });

  useEffect(() => {
    const src = pendingQuery.data;
    if (!src || src.status !== "ready" || triggeredPending.current) return;
    triggeredPending.current = true;
    setAutoGenerating(true);
    createShortNote(src.id, 20, pendingLanguage, "all")
      .then((res) => {
        toast.success("Short Notes ready");
        router.replace(`/short-notes/${res.shortNote.id}`);
      })
      .catch((err) => {
        setAutoGenerating(false);
        toast.error(err instanceof Error ? err.message : "Could not generate Short Notes");
      });
  }, [pendingQuery.data, pendingLanguage, router]);

  const sourcesQuery = useQuery({
    queryKey: ["sources-for-short-notes"],
    queryFn: () => listSources(50),
  });

  const readySources = useMemo(
    () => (sourcesQuery.data?.items ?? []).filter((s) => s.status === "ready"),
    [sourcesQuery.data?.items]
  );

  const generateMutation = useMutation({
    mutationFn: () => createShortNote(selectedSource!, topicCount, language, coverage),
    onSuccess: (res) => {
      toast.success("Short Notes created");
      router.push(`/short-notes/${res.shortNote.id}`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to generate Short Notes"),
  });

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.overview.toLowerCase().includes(q) ||
        (n.sourceTitle ?? "").toLowerCase().includes(q)
    );
  }, [notes, search]);

  async function handleDelete(item: ApiShortNote) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    setDeletingId(item.id);
    try {
      await deleteShortNote(item.id);
      setNotes((prev) => prev.filter((n) => n.id !== item.id));
      toast.success("Short Notes deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="content-section">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div className="page-header mb-0">
          <h1>Short Notes</h1>
          <p className="text-muted mb-0">
            All main topics, subtopics, key points, and topic MCQs — extendable up to 100+ topics.
          </p>
        </div>
        <Link href="/sources/new" className="btn btn-primary btn-sm">
          <i className="fa-solid fa-circle-plus me-1"></i> Import URL / Doc
        </Link>
      </div>

      {/* Pending auto-generation banner from /sources/new */}
      {pendingSourceId && (
        <div className="card border-primary mb-4">
          <div className="card-body">
            {pendingQuery.data?.status === "failed" ? (
              <div>
                <h6 className="fw-semibold text-danger mb-1">
                  <i className="fa-solid fa-triangle-exclamation me-2"></i> Source import failed
                </h6>
                <p className="text-muted mb-2" style={{ fontSize: "0.875rem" }}>
                  {pendingQuery.data.processing.error || "Could not process this source."}
                </p>
                <Link href={`/sources/${pendingSourceId}`} className="btn btn-sm btn-outline-custom">
                  Open source to paste transcript or retry
                </Link>
              </div>
            ) : (
              <div>
                <h6 className="fw-semibold d-flex align-items-center gap-2 mb-1">
                  <span className="spinner-border spinner-border-sm text-primary" role="status"></span>
                  {autoGenerating
                    ? "Generating Short Notes (topics, points & MCQs)…"
                    : `Processing source: ${pendingQuery.data?.title ?? "Loading…"}`}
                </h6>
                <p className="text-muted mb-2" style={{ fontSize: "0.875rem" }}>
                  {autoGenerating
                    ? "Extracting main topics, subtopics, key points, and practice questions."
                    : stageLabel(pendingQuery.data?.processing.stage ?? undefined)}
                </p>
                {!autoGenerating && pendingQuery.data && (
                  <div className="progress" style={{ height: "0.45rem" }}>
                    <div
                      className="progress-bar"
                      role="progressbar"
                      style={{ width: `${Math.max(8, pendingQuery.data.processing.progress ?? 8)}%` }}
                    ></div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Short Notes from Existing Source */}
      <div className="card mb-4">
        <div className="card-body">
          <h5 className="card-title fw-semibold d-flex align-items-center gap-2">
            <i className="fa-solid fa-bolt text-primary"></i> Create Short Notes from a source
          </h5>
          <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
            Select any processed YouTube video or document to extract topics, subtopics, points, and MCQs.
          </p>

          {sourcesQuery.isPending ? (
            <div className="placeholder-glow">
              <div className="placeholder col-12" style={{ height: "5rem" }}></div>
            </div>
          ) : readySources.length === 0 ? (
            <div className="border border-dashed rounded-3 p-3">
              <p className="text-muted mb-2" style={{ fontSize: "0.875rem" }}>
                No processed sources yet. Import a YouTube link or document first.
              </p>
              <Link href="/sources/new" className="btn btn-outline-custom btn-sm">
                <i className="fa-solid fa-circle-plus me-1"></i> Add a source
              </Link>
            </div>
          ) : (
            <>
              <div className="pe-1 mb-3" style={{ maxHeight: "15rem", overflowY: "auto" }}>
                <div className="row g-2">
                  {readySources.map((s) => (
                    <div className="col-12 col-sm-6" key={s.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedSource(s.id)}
                        className={`btn text-start p-3 w-100 border rounded-3 ${
                          selectedSource === s.id ? "border-primary bg-primary bg-opacity-10" : ""
                        }`}
                      >
                        <div className="d-flex align-items-center gap-2">
                          <i
                            className={`${
                              s.type === "youtube" ? "fa-brands fa-youtube text-danger" : "fa-regular fa-file text-muted"
                            }`}
                          ></i>
                          <span className="text-truncate fw-medium flex-grow-1">{s.title}</span>
                          <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>
                            {s.type}
                          </span>
                        </div>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="d-flex flex-wrap align-items-start gap-4 mb-3">
                <div>
                  <small className="text-muted fw-medium d-block mb-1">Topic coverage</small>
                  <div className="d-flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setCoverage("all")}
                      className={`btn btn-sm rounded-pill ${
                        coverage === "all" ? "btn-primary" : "btn-outline-custom"
                      }`}
                    >
                      <i className="fa-solid fa-wand-magic-sparkles me-1"></i>
                      All topics (complete)
                    </button>
                    {INITIAL_TOPIC_COUNTS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setCoverage("batch");
                          setTopicCount(n);
                        }}
                        className={`btn btn-sm rounded-pill ${
                          coverage === "batch" && topicCount === n ? "btn-primary" : "btn-outline-custom"
                        }`}
                      >
                        {n} topics
                      </button>
                    ))}
                  </div>
                  <small className="text-muted d-block mt-1" style={{ fontSize: "0.75rem" }}>
                    {coverage === "all"
                      ? "Covers every topic, point, and MCQ across the entire video or document so nothing is missed."
                      : `Generates an initial batch of ${topicCount} topics — you can extend more anytime.`}
                  </small>
                </div>
                <div>
                  <small className="text-muted fw-medium d-block mb-1">Language</small>
                  <div className="d-flex gap-1">
                    <button
                      type="button"
                      onClick={() => setLanguage("en")}
                      className={`btn btn-sm rounded-pill ${
                        language === "en" ? "btn-primary" : "btn-outline-custom"
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage("hi")}
                      className={`btn btn-sm rounded-pill ${
                        language === "hi" ? "btn-primary" : "btn-outline-custom"
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={!selectedSource || generateMutation.isPending}
                onClick={() => generateMutation.mutate()}
              >
                {generateMutation.isPending ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Generating Short Notes…
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-bolt me-2"></i> Generate Short Notes
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Existing Short Notes Library */}
      {notes.length > 0 && (
        <div>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <h5 className="fw-semibold mb-0">Your Short Notes ({notes.length})</h5>
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ width: "14rem" }}
              placeholder="Search Short Notes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="row g-3">
            {filteredNotes.map((item) => {
              const mcqCount = item.topics.reduce((s, t) => s + (t.questions?.length ?? 0), 0);
              return (
                <div className="col-12 col-sm-6 col-lg-4" key={item.id}>
                  <div className="card card-hover-minimal h-100 d-flex flex-column">
                    <div className="card-body d-flex flex-column justify-content-between gap-3">
                      <div>
                        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                          <span className="badge bg-primary bg-opacity-10 text-primary">
                            {item.topics.length} topics
                          </span>
                          <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                            {new Date(item.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <Link href={`/short-notes/${item.id}`} className="text-decoration-none text-reset">
                          <h6 className="card-title fw-semibold text-truncate-2 mb-1">{item.title}</h6>
                        </Link>
                        {item.overview && (
                          <p className="card-text text-muted text-truncate-2 mb-0" style={{ fontSize: "0.85rem" }}>
                            {item.overview}
                          </p>
                        )}
                      </div>
                      <div className="d-flex align-items-center justify-content-between gap-2 pt-2 border-top">
                        <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                          {mcqCount} MCQs{item.hasMore ? " · Extendable" : ""}
                        </span>
                        <div className="d-flex gap-1">
                          <Link href={`/short-notes/${item.id}`} className="btn btn-sm btn-outline-custom">
                            Open
                          </Link>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item)}
                            title="Delete"
                          >
                            {deletingId === item.id ? (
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
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
