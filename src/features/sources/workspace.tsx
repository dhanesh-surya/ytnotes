"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  askSource,
  attachTranscript,
  createSource,
  deleteSource,
  getChunks,
  getSource,
  runSummary,
} from "@/features/sources/api";
import { generateNotes } from "@/features/notes/api";
import { generateCourse as generateCourseApi } from "@/features/courses/api";
import { generateQuiz } from "@/features/quizzes/api";
import { generateFlashcards } from "@/features/flashcards/api";
import { formatTimestamp } from "@/lib/youtube/chunk";
import { StatusBadge, stageLabel, formatDuration } from "@/components/status-badge";
import { AiText, InlineText } from "@/components/ai-text";
import type {
  AskResponse,
  CourseDifficulty,
  DeckStyleDto,
  NoteStyle,
  SummarizeResponse,
  SummaryStyle,
} from "@/lib/dto";

const STYLES: { key: SummaryStyle; label: string; blurb: string }[] = [
  { key: "quick", label: "Quick", blurb: "100–200 words, essentials only" },
  { key: "standard", label: "Standard", blurb: "Detailed faithful overview" },
  { key: "detailed", label: "Detailed", blurb: "Section-by-section breakdown" },
  { key: "exam", label: "Exam prep", blurb: "Definitions, facts, likely questions" },
];

const NOTE_STYLES: { key: NoteStyle; label: string }[] = [
  { key: "structured", label: "Structured" },
  { key: "outline", label: "Outline" },
  { key: "flashcard-friendly", label: "Flashcard-friendly" },
];

const DIFFICULTIES: { key: Exclude<CourseDifficulty, undefined>; label: string }[] = [
  { key: "beginner", label: "Beginner" },
  { key: "intermediate", label: "Intermediate" },
  { key: "advanced", label: "Advanced" },
];

const QUIZ_COUNTS = [5, 8, 12, 15, 20] as const;

const DECK_STYLES: { key: DeckStyleDto; label: string }[] = [
  { key: "basic", label: "Basic Q&A" },
  { key: "detailed", label: "Detailed" },
  { key: "cloze", label: "Cloze" },
];

const FLASHCARD_COUNTS = [10, 20, 30, 40] as const;

const QUICK_QUESTIONS = [
  "Explain this like I'm a beginner",
  "Give me a concrete real-world example",
  "Quiz me on the key points",
  "What are common misconceptions here?",
  "Turn this into an actionable checklist",
  "Summarize the 3 biggest takeaways",
];

function anchorFor(item: { startTime?: number; pageStart?: number; videoId?: string }, videoId?: string) {
  if (item.startTime != null && videoId)
    return { href: `https://youtu.be/${videoId}?t=${Math.floor(item.startTime)}`, label: formatTimestamp(item.startTime) };
  if (item.pageStart != null) return { href: null as string | null, label: `p. ${item.pageStart}` };
  return { href: null as string | null, label: "" };
}

function sourceIcon(type: string) {
  if (type === "youtube") return "fa-solid fa-video";
  if (type === "pdf") return "fa-regular fa-file-pdf";
  if (type === "docx") return "fa-regular fa-file-word";
  return "fa-regular fa-file-lines";
}

function transcriptLabel(src?: string) {
  if (src === "captions") return "Captions";
  if (src === "speech_to_text") return "Speech-to-text";
  if (src === "manual") return "Manual transcript";
  return null;
}

function estimateReadTime(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return { words, mins };
}

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  } catch {
    toast.error("Could not copy to clipboard");
  }
}

export function SourceWorkspace({ sourceId }: { sourceId: string }) {
  const router = useRouter();
  const qc = useQueryClient();

  // Summary & Q&A state
  const [activeStyle, setActiveStyle] = useState<SummaryStyle>("standard");
  const [generatingAll, setGeneratingAll] = useState(false);
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState<{ role: "user" | "assistant"; content: string; model?: string }[]>([]);

  // Study material options
  const [genLanguage, setGenLanguage] = useState<"en" | "hi">("en");
  const [noteStyle, setNoteStyle] = useState<NoteStyle>("structured");
  const [courseDifficulty, setCourseDifficulty] = useState<Exclude<CourseDifficulty, undefined>>("beginner");
  const [quizDifficulty, setQuizDifficulty] = useState<Exclude<CourseDifficulty, undefined>>("beginner");
  const [quizCount, setQuizCount] = useState<number>(8);
  const [deckStyle, setDeckStyle] = useState<DeckStyleDto>("basic");
  const [deckCount, setDeckCount] = useState<number>(20);

  // Concepts & Transcript state
  const [conceptFilter, setConceptFilter] = useState("");
  const [chunkLimit, setChunkLimit] = useState(40);
  const [chunkFilter, setChunkFilter] = useState("");
  const [chunksExpanded, setChunksExpanded] = useState(false);

  // Manual transcript fallback
  const [transcriptText, setTranscriptText] = useState("");

  const chatEnd = useRef<HTMLDivElement>(null);
  const askSectionRef = useRef<HTMLDivElement>(null);
  const askInputRef = useRef<HTMLInputElement>(null);

  const sourceQuery = useQuery({
    queryKey: ["source", sourceId],
    queryFn: () => getSource(sourceId).then((r) => r.source),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === "ready" || status === "failed" || status === undefined ? false : 2000;
    },
  });

  const source = sourceQuery.data;
  const isVideo = source?.type === "youtube";
  const isProcessing = source && (source.status === "queued" || source.status === "processing");

  const chunksQuery = useQuery({
    queryKey: ["chunks", sourceId, chunkLimit],
    queryFn: () => getChunks(sourceId, chunkLimit),
    enabled: source?.status === "ready",
  });

  const summarizeMutation = useMutation<SummarizeResponse, Error, SummaryStyle>({
    mutationFn: (style) => runSummary(sourceId, style),
    onSuccess: (res) => {
      toast.success(`${res.style} summary ready (${res.provider})`);
      qc.invalidateQueries({ queryKey: ["source", sourceId] });
    },
    onError: (err) => toast.error(err.message),
  });

  const askMutation = useMutation<AskResponse, Error, string>({
    mutationFn: (q) =>
      askSource(
        sourceId,
        q,
        chat.slice(-6).map(({ role, content }) => ({ role, content }))
      ),
    onSuccess: (res) => {
      setChat((c) => [...c, { role: "assistant", content: res.answer, model: `${res.provider}/${res.model}` }]);
      qc.invalidateQueries({ queryKey: ["source", sourceId] });
      queueMicrotask(() => chatEnd.current?.scrollIntoView({ behavior: "smooth" }));
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteSource(sourceId),
    onSuccess: () => {
      toast.success("Source removed");
      router.push("/dashboard");
    },
    onError: (err) => toast.error(err.message),
  });

  const retryMutation = useMutation({
    mutationFn: () => createSource(source!.url),
    onSuccess: () => {
      toast.success("Retry queued");
      qc.invalidateQueries({ queryKey: ["source", sourceId] });
      qc.invalidateQueries({ queryKey: ["chunks", sourceId] });
    },
    onError: (err) => toast.error(err.message),
  });

  const transcriptMutation = useMutation({
    mutationFn: (text: string) => attachTranscript(sourceId, text),
    onSuccess: () => {
      toast.success("Transcript added — reprocessing");
      setTranscriptText("");
      qc.invalidateQueries({ queryKey: ["source", sourceId] });
      qc.invalidateQueries({ queryKey: ["chunks", sourceId] });
    },
    onError: (err) => toast.error(err.message),
  });

  const notesMutation = useMutation({
    mutationFn: () => generateNotes(sourceId, noteStyle, genLanguage),
    onSuccess: (res) => {
      toast.success("Notes generated");
      router.push(`/notes/${res.note.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const courseMutation = useMutation({
    mutationFn: () => generateCourseApi(sourceId, courseDifficulty, genLanguage),
    onSuccess: (res) => {
      toast.success("Course generated");
      router.push(`/courses/${res.course.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const quizMutation = useMutation({
    mutationFn: () => generateQuiz(sourceId, quizDifficulty, quizCount, genLanguage),
    onSuccess: (res) => {
      toast.success("Quiz generated");
      router.push(`/quizzes/${res.quiz.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const flashcardsMutation = useMutation({
    mutationFn: () => generateFlashcards(sourceId, deckStyle, deckCount, genLanguage),
    onSuccess: (res) => {
      toast.success("Flashcard deck generated");
      router.push(`/flashcards/${res.deck.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const filteredConcepts = useMemo(() => {
    const list = source?.concepts ?? [];
    const q = conceptFilter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) => c.name.toLowerCase().includes(q) || c.definition.toLowerCase().includes(q)
    );
  }, [source?.concepts, conceptFilter]);

  const filteredChunks = useMemo(() => {
    const items = chunksQuery.data?.items ?? [];
    const q = chunkFilter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) => c.text.toLowerCase().includes(q));
  }, [chunksQuery.data?.items, chunkFilter]);

  function submitQuestion(qText: string) {
    const q = qText.trim();
    if (!q || askMutation.isPending) return;
    setChat((c) => [...c, { role: "user", content: q }]);
    setQuestion("");
    askMutation.mutate(q);
  }

  function prefillAsk(prompt: string, autoSend = false) {
    askSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (autoSend && !askMutation.isPending) {
      submitQuestion(prompt);
    } else {
      setQuestion(prompt);
      setTimeout(() => askInputRef.current?.focus(), 250);
    }
  }

  async function handleGenerateAllMissing() {
    if (!source || generatingAll) return;
    const missing = STYLES.filter((s) => !source.summaries?.[s.key]);
    if (missing.length === 0) return;
    setGeneratingAll(true);
    try {
      for (const s of missing) {
        setActiveStyle(s.key);
        await runSummary(sourceId, s.key);
        qc.invalidateQueries({ queryKey: ["source", sourceId] });
      }
      toast.success(`Generated ${missing.length} summaries`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed while generating summaries");
    } finally {
      setGeneratingAll(false);
    }
  }

  if (sourceQuery.isPending) {
    return (
      <div className="d-flex flex-column gap-3">
        <div className="placeholder-glow">
          <div className="placeholder col-4" style={{ height: "2rem" }}></div>
        </div>
        <div className="placeholder-glow">
          <div className="placeholder col-12" style={{ height: "10rem" }}></div>
        </div>
        <div className="placeholder-glow">
          <div className="placeholder col-12" style={{ height: "16rem" }}></div>
        </div>
      </div>
    );
  }

  if (sourceQuery.error || !source) {
    return (
      <div className="card">
        <div className="card-body">
          <h5 className="card-title fw-semibold">Could not load this source</h5>
          <p className="card-text text-muted">
            {sourceQuery.error instanceof Error ? sourceQuery.error.message : "Unknown error"}
          </p>
        </div>
      </div>
    );
  }

  const ytUrl = source.videoId ? `https://www.youtube.com/watch?v=${source.videoId}` : undefined;
  const active = source.summaries?.[activeStyle];
  const activeStyleMeta = STYLES.find((s) => s.key === activeStyle);
  const summaryCount = Object.keys(source.summaries ?? {}).length;
  const missingSummaryCount = STYLES.length - summaryCount;
  const tLabel = isVideo ? transcriptLabel(source.transcriptSource) : null;
  const estSourceReadMins = source.stats?.transcriptChars
    ? Math.max(1, Math.round(source.stats.transcriptChars / 1000))
    : null;

  const activeSummaryMd = active
    ? `# ${source.title} — ${activeStyleMeta?.label ?? activeStyle} Summary\n\n${active.text}\n\n## Key Points\n${active.keyPoints.map((k) => `- ${k}`).join("\n")}\n`
    : "";

  return (
    <div className="content-section">
      <Link
        href="/dashboard"
        className="d-inline-flex align-items-center gap-1 text-muted text-decoration-none mb-3"
        style={{ fontSize: "0.875rem" }}
      >
        <i className="fa-solid fa-arrow-left"></i> Dashboard
      </Link>

      {/* Header / Source Overview */}
      <div className="d-flex flex-column flex-md-row gap-4 mb-3">
        {isVideo && source.thumbnailUrl ? (
          <Image
            src={source.thumbnailUrl}
            alt=""
            width={320}
            height={180}
            className="d-none d-md-block rounded-3"
            style={{ width: "20rem", height: "auto" }}
          />
        ) : (
          <div
            className="d-none d-md-flex align-items-center justify-content-center rounded-3 border bg-light"
            style={{ width: "10rem", height: "10rem" }}
          >
            <i className={`${sourceIcon(source.type)} text-muted`} style={{ fontSize: "2.5rem" }}></i>
          </div>
        )}
        <div className="card flex-grow-1">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <StatusBadge status={source.status} />
              <span className="badge bg-outline-secondary text-uppercase">{source.type}</span>
              {tLabel && <span className="badge bg-outline-secondary">{tLabel}</span>}
              {summaryCount > 0 && (
                <span className="badge bg-secondary">{summaryCount}/{STYLES.length} summaries</span>
              )}
              {source.concepts && source.concepts.length > 0 && (
                <span className="badge bg-outline-secondary">{source.concepts.length} concepts</span>
              )}
            </div>
            <h5 className="card-title fw-semibold">{source.title}</h5>
            <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
              {[
                source.authorName,
                source.stats?.chunkCount ? `${source.stats.chunkCount} chunks` : null,
                estSourceReadMins ? `~${estSourceReadMins} min read` : null,
                isVideo ? formatDuration(source.durationSec) ?? null : null,
                !isVideo && source.metadata?.pages ? `${source.metadata.pages} pages` : null,
                !isVideo && source.metadata?.sizeBytes
                  ? `${(source.metadata.sizeBytes / 1e6).toFixed(1)} MB`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ") || "Learning source"}
            </p>
            <div className="d-flex flex-wrap gap-2 mt-3">
              {ytUrl && (
                <a href={ytUrl} target="_blank" rel="noreferrer" className="btn btn-outline-custom btn-sm">
                  <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> Watch
                </a>
              )}
              <button
                type="button"
                className="btn btn-outline-custom btn-sm"
                onClick={() => copyText(window.location.href, "Source link")}
              >
                <i className="fa-solid fa-link me-1"></i> Copy link
              </button>
              {source.status === "failed" && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => retryMutation.mutate()}
                  disabled={retryMutation.isPending}
                >
                  {retryMutation.isPending ? (
                    <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                  ) : (
                    <i className="fa-solid fa-rotate-right me-1"></i>
                  )}
                  Retry import
                </button>
              )}
              <button
                className="btn btn-danger btn-sm ms-auto"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (window.confirm("Delete this source, its chunks and summaries?")) {
                    deleteMutation.mutate();
                  }
                }}
              >
                <i className="fa-solid fa-trash me-1"></i> Delete
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Jump Navigation */}
      {source.status === "ready" && (
        <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
          <small className="text-muted fw-medium me-1">Jump to:</small>
          <a href="#section-summaries" className="btn btn-sm btn-outline-custom rounded-pill">
            <i className="fa-solid fa-wand-magic-sparkles me-1"></i> Summaries
          </a>
          <a href="#section-study" className="btn btn-sm btn-outline-custom rounded-pill">
            <i className="fa-solid fa-graduation-cap me-1"></i> Study material
          </a>
          <a href="#section-concepts" className="btn btn-sm btn-outline-custom rounded-pill">
            <i className="fa-solid fa-layer-group me-1"></i> Concepts
          </a>
          <a href="#section-chunks" className="btn btn-sm btn-outline-custom rounded-pill">
            <i className="fa-regular fa-clock me-1"></i> {isVideo ? "Transcript" : "Document"}
          </a>
          <a href="#section-ask" className="btn btn-sm btn-outline-custom rounded-pill">
            <i className="fa-solid fa-paper-plane me-1"></i> Ask AI
          </a>
        </div>
      )}

      {isProcessing && (
        <div className="card mb-4">
          <div className="card-body">
            <h6 className="card-title fw-semibold d-flex align-items-center gap-2">
              <span className="spinner-border spinner-border-sm" role="status"></span> Processing
            </h6>
            <p className="card-text text-muted">{stageLabel(source.processing.stage ?? undefined)}</p>
            <div className="progress" style={{ height: "0.5rem" }}>
              <div
                className="progress-bar"
                role="progressbar"
                style={{ width: `${Math.max(5, source.processing.progress ?? 5)}%` }}
              ></div>
            </div>
            <small className="text-muted d-block mt-2">
              {source.processing.progress ?? 0}% — updates automatically while the job runs.
              {source.type === "pdf"
                ? " PDF extraction runs locally — files are never sent to the AI provider."
                : ""}
            </small>
          </div>
        </div>
      )}

      {source.status === "failed" && (
        <div className="card border-danger mb-4">
          <div className="card-body">
            <h6 className="card-title fw-semibold d-flex align-items-center gap-2 text-danger">
              <i className="fa-solid fa-triangle-exclamation"></i> Import failed
            </h6>
            <p className="card-text text-muted">{source.processing.error}</p>
            {isVideo && (
              <div className="mt-3">
                <label htmlFor="manual-transcript" className="form-label fw-medium" style={{ fontSize: "0.875rem" }}>
                  Paste a transcript to continue
                </label>
                <textarea
                  id="manual-transcript"
                  className="form-control mb-2"
                  rows={6}
                  placeholder="Paste the video's transcript or your own notes here (at least a few sentences)…"
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={transcriptMutation.isPending || transcriptText.trim().length < 50}
                  onClick={() => transcriptMutation.mutate(transcriptText.trim())}
                >
                  {transcriptMutation.isPending ? (
                    <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                  ) : (
                    <i className="fa-solid fa-file-circle-plus me-1"></i>
                  )}
                  Use this transcript
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 1. AI Summaries */}
      {source.status === "ready" && (
        <div id="section-summaries" className="card mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <h6 className="card-title fw-semibold d-flex align-items-center gap-2 mb-0">
                <i className="fa-solid fa-wand-magic-sparkles"></i> AI summaries
              </h6>
              {missingSummaryCount > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-custom"
                  onClick={handleGenerateAllMissing}
                  disabled={generatingAll || summarizeMutation.isPending}
                >
                  {generatingAll ? (
                    <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                  ) : (
                    <i className="fa-solid fa-bolt me-1"></i>
                  )}
                  Generate all missing ({missingSummaryCount})
                </button>
              )}
            </div>
            <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
              Four tailored views of the same material. Concepts are extracted once; each style is generated on demand
              from source-backed chunks.
            </p>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {STYLES.map((s) => (
                <button
                  key={s.key}
                  title={s.blurb}
                  onClick={() => setActiveStyle(s.key)}
                  className={`btn btn-sm rounded-pill ${activeStyle === s.key ? "btn-primary" : "btn-outline-custom"} ${source.summaries?.[s.key] && activeStyle !== s.key ? "border-primary" : ""}`}
                >
                  {s.label}
                  {source.summaries?.[s.key] ? " ✓" : ""}
                </button>
              ))}
            </div>
            {active ? (
              <div className="border rounded-3 p-3 bg-body-tertiary bg-opacity-25">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 pb-2 border-bottom">
                  <small className="text-muted">
                    <span className="fw-medium text-body text-capitalize">{activeStyle}</span> · {activeStyleMeta?.blurb} ·{" "}
                    {estimateReadTime(active.text).words} words (~{estimateReadTime(active.text).mins} min read) ·{" "}
                    {active.provider}/{active.model} · {new Date(active.generatedAt).toLocaleString()}
                  </small>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-custom"
                      onClick={() => copyText(activeSummaryMd, "Summary")}
                    >
                      <i className="fa-regular fa-copy me-1"></i> Copy
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-custom"
                      onClick={() =>
                        downloadMarkdown(
                          `${source.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${activeStyle}.md`,
                          activeSummaryMd
                        )
                      }
                    >
                      <i className="fa-solid fa-download me-1"></i> Export .md
                    </button>
                  </div>
                </div>
                <AiText text={active.text} className="mb-3" style={{ fontSize: "0.9rem", lineHeight: "1.65" }} />
                {active.keyPoints.length > 0 && (
                  <div className="pt-2 border-top">
                    <p className="fw-semibold d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem" }}>
                      <i className="fa-solid fa-list-check text-primary"></i> Key takeaways ({active.keyPoints.length})
                    </p>
                    <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                      {active.keyPoints.map((k, i) => (
                        <li
                          key={i}
                          className="d-flex align-items-start gap-2 rounded-2 p-2 border bg-body"
                          style={{ fontSize: "0.875rem" }}
                        >
                          <span className="badge bg-primary bg-opacity-10 text-primary mt-1">{i + 1}</span>
                          <span>
                            <InlineText text={k} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                No {activeStyle} summary yet. {activeStyleMeta?.blurb}.
              </p>
            )}
            <button
              className="btn btn-primary mt-3"
              onClick={() => summarizeMutation.mutate(activeStyle)}
              disabled={summarizeMutation.isPending || generatingAll}
            >
              {summarizeMutation.isPending ? (
                <span className="spinner-border spinner-border-sm me-2" role="status"></span>
              ) : (
                <i className="fa-solid fa-wand-magic-sparkles me-2"></i>
              )}
              {active ? "Regenerate" : "Generate"} {activeStyle} summary
            </button>
          </div>
        </div>
      )}

      {/* 2. Generate Study Material (Study Studio) */}
      {source.status === "ready" && (
        <div id="section-study" className="card mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <h6 className="card-title fw-semibold d-flex align-items-center gap-2 mb-0">
                <i className="fa-solid fa-graduation-cap"></i> Study material studio
              </h6>
              <div className="d-flex align-items-center gap-2">
                <small className="text-muted fw-medium">Language:</small>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill ${genLanguage === "en" ? "btn-primary" : "btn-outline-custom"}`}
                    onClick={() => setGenLanguage("en")}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill ${genLanguage === "hi" ? "btn-primary" : "btn-outline-custom"}`}
                    onClick={() => setGenLanguage("hi")}
                  >
                    हिन्दी
                  </button>
                </div>
              </div>
            </div>
            <p className="card-text text-muted mb-3" style={{ fontSize: "0.875rem" }}>
              Customize style, difficulty, and length before generating notes, courses, quizzes, or flashcards.
            </p>

            <div className="row g-3">
              {/* Notes */}
              <div className="col-12 col-md-6">
                <div className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="fw-semibold d-flex align-items-center gap-2 mb-1" style={{ fontSize: "0.9rem" }}>
                      <i className="fa-regular fa-file text-primary"></i> Study notes
                    </div>
                    <p className="text-muted mb-2" style={{ fontSize: "0.8125rem" }}>
                      Organized revision notes tailored to your preferred format.
                    </p>
                    <div className="d-flex flex-wrap gap-1">
                      {NOTE_STYLES.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          className={`btn btn-sm rounded-pill ${noteStyle === s.key ? "btn-primary" : "btn-outline-custom"}`}
                          onClick={() => setNoteStyle(s.key)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-custom btn-sm align-self-start"
                    onClick={() => notesMutation.mutate()}
                    disabled={notesMutation.isPending}
                  >
                    {notesMutation.isPending ? (
                      <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                    ) : (
                      <i className="fa-regular fa-file me-1"></i>
                    )}
                    Generate {noteStyle} notes
                  </button>
                </div>
              </div>

              {/* Course */}
              <div className="col-12 col-md-6">
                <div className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="fw-semibold d-flex align-items-center gap-2 mb-1" style={{ fontSize: "0.9rem" }}>
                      <i className="fa-solid fa-layer-group text-primary"></i> Guided course
                    </div>
                    <p className="text-muted mb-2" style={{ fontSize: "0.8125rem" }}>
                      Step-by-step lessons with learning objectives and exercises.
                    </p>
                    <div className="d-flex flex-wrap gap-1">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.key}
                          type="button"
                          className={`btn btn-sm rounded-pill ${courseDifficulty === d.key ? "btn-primary" : "btn-outline-custom"}`}
                          onClick={() => setCourseDifficulty(d.key)}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-custom btn-sm align-self-start"
                    onClick={() => courseMutation.mutate()}
                    disabled={courseMutation.isPending}
                  >
                    {courseMutation.isPending ? (
                      <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                    ) : (
                      <i className="fa-solid fa-layer-group me-1"></i>
                    )}
                    Generate {courseDifficulty} course
                  </button>
                </div>
              </div>

              {/* Quiz */}
              <div className="col-12 col-md-6">
                <div className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="fw-semibold d-flex align-items-center gap-2 mb-1" style={{ fontSize: "0.9rem" }}>
                      <i className="fa-solid fa-list-check text-primary"></i> Practice quiz
                    </div>
                    <p className="text-muted mb-2" style={{ fontSize: "0.8125rem" }}>
                      Mixed MCQs, true/false, and short-answer checks with explanations.
                    </p>
                    <div className="d-flex flex-wrap gap-1 mb-2">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.key}
                          type="button"
                          className={`btn btn-sm rounded-pill ${quizDifficulty === d.key ? "btn-primary" : "btn-outline-custom"}`}
                          onClick={() => setQuizDifficulty(d.key)}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    <div className="d-flex align-items-center flex-wrap gap-1">
                      <small className="text-muted me-1">Questions:</small>
                      {QUIZ_COUNTS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`btn btn-sm rounded-pill ${quizCount === n ? "btn-primary" : "btn-outline-custom"}`}
                          onClick={() => setQuizCount(n)}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-custom btn-sm align-self-start"
                    onClick={() => quizMutation.mutate()}
                    disabled={quizMutation.isPending}
                  >
                    {quizMutation.isPending ? (
                      <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                    ) : (
                      <i className="fa-solid fa-list-check me-1"></i>
                    )}
                    Generate {quizCount}-question quiz
                  </button>
                </div>
              </div>

              {/* Flashcards */}
              <div className="col-12 col-md-6">
                <div className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="fw-semibold d-flex align-items-center gap-2 mb-1" style={{ fontSize: "0.9rem" }}>
                      <i className="fa-solid fa-book text-primary"></i> Flashcard deck
                    </div>
                    <p className="text-muted mb-2" style={{ fontSize: "0.8125rem" }}>
                      Active-recall cards for spaced repetition and quick review.
                    </p>
                    <div className="d-flex flex-wrap gap-1 mb-2">
                      {DECK_STYLES.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          className={`btn btn-sm rounded-pill ${deckStyle === s.key ? "btn-primary" : "btn-outline-custom"}`}
                          onClick={() => setDeckStyle(s.key)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="d-flex align-items-center flex-wrap gap-1">
                      <small className="text-muted me-1">Cards:</small>
                      {FLASHCARD_COUNTS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`btn btn-sm rounded-pill ${deckCount === n ? "btn-primary" : "btn-outline-custom"}`}
                          onClick={() => setDeckCount(n)}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-custom btn-sm align-self-start"
                    onClick={() => flashcardsMutation.mutate()}
                    disabled={flashcardsMutation.isPending}
                  >
                    {flashcardsMutation.isPending ? (
                      <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                    ) : (
                      <i className="fa-solid fa-book me-1"></i>
                    )}
                    Generate {deckCount} flashcards
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Key Concepts */}
      {source.status === "ready" && (
        <div id="section-concepts" className="card mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <h6 className="card-title fw-semibold d-flex align-items-center gap-2 mb-0">
                <i className="fa-solid fa-layer-group"></i> Key concepts
                {source.concepts && source.concepts.length > 0 && (
                  <span className="badge bg-secondary">{source.concepts.length}</span>
                )}
              </h6>
              {source.concepts && source.concepts.length > 0 && (
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    style={{ width: "13rem" }}
                    placeholder="Filter concepts…"
                    value={conceptFilter}
                    onChange={(e) => setConceptFilter(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-custom"
                    onClick={() =>
                      copyText(
                        source.concepts!.map((c) => `**${c.name}**: ${c.definition}`).join("\n"),
                        "Concepts glossary"
                      )
                    }
                  >
                    <i className="fa-regular fa-copy me-1"></i> Copy glossary
                  </button>
                </div>
              )}
            </div>

            {source.concepts && source.concepts.length > 0 ? (
              filteredConcepts.length > 0 ? (
                <div className="row g-3">
                  {filteredConcepts.map((c, i) => (
                    <div className="col-12 col-sm-6" key={i}>
                      <div className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between gap-2">
                        <div>
                          <p className="fw-semibold mb-1" style={{ fontSize: "0.875rem" }}>
                            <InlineText text={c.name} />
                          </p>
                          <p className="text-muted mb-0" style={{ fontSize: "0.85rem" }}>
                            <InlineText text={c.definition} />
                          </p>
                        </div>
                        <div className="d-flex justify-content-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-custom rounded-pill"
                            onClick={() =>
                              prefillAsk(`Explain "${c.name}" in detail with an example from the material.`, true)
                            }
                          >
                            <i className="fa-solid fa-paper-plane me-1"></i> Ask AI
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                  No concepts match &ldquo;{conceptFilter}&rdquo;.
                </p>
              )
            ) : (
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                  Key concepts are extracted automatically the first time you generate a summary.
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-custom"
                  onClick={() => summarizeMutation.mutate("quick")}
                  disabled={summarizeMutation.isPending}
                >
                  <i className="fa-solid fa-wand-magic-sparkles me-1"></i> Extract now
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Transcript / Document Text */}
      {source.status === "ready" && (
        <div id="section-chunks" className="card mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <h6 className="card-title fw-semibold d-flex align-items-center gap-2 mb-0">
                <i className="fa-regular fa-clock"></i> {isVideo ? "Transcript" : "Document text"}
                {chunksQuery.data && (
                  <span className="badge bg-secondary">
                    {chunksQuery.data.items.length}/{chunksQuery.data.total} chunks
                  </span>
                )}
              </h6>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <input
                  type="search"
                  className="form-control form-control-sm"
                  style={{ width: "13rem" }}
                  placeholder="Search text…"
                  value={chunkFilter}
                  onChange={(e) => setChunkFilter(e.target.value)}
                />
                {chunksQuery.data && chunksQuery.data.items.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-custom"
                      onClick={() => setChunksExpanded((v) => !v)}
                    >
                      <i className={`fa-solid ${chunksExpanded ? "fa-compress" : "fa-expand"} me-1`}></i>
                      {chunksExpanded ? "Collapse" : "Expand"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-custom"
                      onClick={() =>
                        copyText(
                          chunksQuery.data!.items
                            .map((c) => {
                              const a = anchorFor(c, source.videoId);
                              return a.label ? `[${a.label}] ${c.text}` : c.text;
                            })
                            .join("\n\n"),
                          isVideo ? "Transcript" : "Document text"
                        )
                      }
                    >
                      <i className="fa-regular fa-copy me-1"></i> Copy
                    </button>
                  </>
                )}
              </div>
            </div>
            <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
              {isVideo
                ? source.transcriptSource === "manual"
                  ? "Pasted transcript — chunked for study, no video timestamps."
                  : source.transcriptSource === "speech_to_text"
                    ? "Transcribed from audio. Click an approximate timestamp to jump to the video."
                    : "Timestamp-aligned chunks — click a time to jump to the video."
                : "Page-aligned chunks extracted locally from your file."}
              {chunkFilter.trim() && chunksQuery.data
                ? ` · Showing ${filteredChunks.length} matching chunk${filteredChunks.length === 1 ? "" : "s"}`
                : ""}
            </p>
            {chunksQuery.isPending ? (
              <div className="placeholder-glow">
                <div className="placeholder col-12 rounded-3" style={{ height: "8rem" }}></div>
              </div>
            ) : chunksQuery.isError ? (
              <div className="alert alert-danger d-flex align-items-center justify-content-between gap-2 mb-0" role="alert">
                <span>
                  <i className="fa-solid fa-triangle-exclamation me-2"></i>
                  {chunksQuery.error instanceof Error ? chunksQuery.error.message : "Failed to load transcript chunks."}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger flex-shrink-0"
                  onClick={() => chunksQuery.refetch()}
                >
                  <i className="fa-solid fa-rotate me-1"></i> Retry
                </button>
              </div>
            ) : chunksQuery.data && chunksQuery.data.items.length > 0 ? (
              <>
                <ul
                  className="list-unstyled mb-0 pe-1"
                  style={chunksExpanded ? undefined : { maxHeight: "24rem", overflowY: "auto" }}
                >
                  {filteredChunks.map((c) => {
                    const anchor =
                      isVideo && source.transcriptSource === "manual"
                        ? { href: null as string | null, label: "" }
                        : anchorFor(c, source.videoId);
                    return (
                      <li
                        key={c.id}
                        className="mb-2 p-2 rounded-2 border bg-body d-flex align-items-start justify-content-between gap-2"
                        style={{ fontSize: "0.875rem", lineHeight: "1.6" }}
                      >
                        <div>
                          {anchor.href ? (
                            <a
                              href={anchor.href}
                              target="_blank"
                              rel="noreferrer"
                              className="badge bg-primary bg-opacity-10 text-primary me-2 text-decoration-none"
                              style={{ fontFamily: "monospace", fontSize: "0.75rem" }}
                            >
                              {anchor.label}
                            </a>
                          ) : anchor.label ? (
                            <span
                              className="badge bg-secondary bg-opacity-25 text-body me-2"
                              style={{ fontFamily: "monospace", fontSize: "0.75rem" }}
                            >
                              {anchor.label}
                            </span>
                          ) : null}
                          <span>{c.text}</span>
                        </div>
                        <button
                          type="button"
                          title="Ask AI about this excerpt"
                          className="btn btn-sm btn-outline-custom flex-shrink-0"
                          onClick={() =>
                            prefillAsk(
                              `Explain this part${anchor.label ? ` (${anchor.label})` : ""}: "${c.text.slice(0, 180)}${c.text.length > 180 ? "…" : ""}"`
                            )
                          }
                        >
                          <i className="fa-regular fa-comment-dots"></i>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {filteredChunks.length === 0 && (
                  <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                    No loaded chunks match &ldquo;{chunkFilter}&rdquo;.
                  </p>
                )}
                {chunksQuery.data.items.length < chunksQuery.data.total && (
                  <div className="d-flex flex-wrap gap-2 mt-3">
                    <button
                      className="btn btn-outline-custom btn-sm"
                      onClick={() => setChunkLimit((n) => Math.min(200, n + 80))}
                    >
                      Load more
                    </button>
                    {chunksQuery.data.items.length < Math.min(chunksQuery.data.total, 200) && (
                      <button
                        className="btn btn-outline-custom btn-sm"
                        onClick={() => setChunkLimit(Math.min(chunksQuery.data!.total, 200))}
                      >
                        Load all ({Math.min(chunksQuery.data.total, 200)})
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                No transcript chunks found for this source.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 5. Ask the Material */}
      {source.status === "ready" && (
        <div id="section-ask" ref={askSectionRef} className="card mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <h6 className="card-title fw-semibold d-flex align-items-center gap-2 mb-0">
                <i className="fa-solid fa-paper-plane"></i> Ask the material
              </h6>
              {chat.length > 0 && (
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-custom"
                    onClick={() =>
                      copyText(
                        chat.map((m) => `**${m.role === "user" ? "You" : "AI Tutor"}**:\n${m.content}`).join("\n\n---\n\n"),
                        "Q&A conversation"
                      )
                    }
                  >
                    <i className="fa-regular fa-copy me-1"></i> Copy Q&amp;A
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-custom"
                    onClick={() => setChat([])}
                  >
                    <i className="fa-solid fa-broom me-1"></i> Clear
                  </button>
                </div>
              )}
            </div>
            <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
              Context-matched Q&amp;A grounded in this source&rsquo;s chunks, with timestamp or page citations.
            </p>
            {chat.length > 0 && (
              <div className="mb-3 pe-1" style={{ maxHeight: "26rem", overflowY: "auto" }}>
                {chat.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-3 p-3 mb-2 border ${m.role === "user" ? "ms-4 ms-md-5 bg-primary bg-opacity-10 border-primary border-opacity-25" : "me-4 me-md-5 bg-body-tertiary"}`}
                    style={{ fontSize: "0.875rem" }}
                  >
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                      <small className="fw-semibold text-muted">
                        {m.role === "user" ? "You" : "AI Tutor"}
                        {m.model ? ` · ${m.model}` : ""}
                      </small>
                      {m.role === "assistant" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-link text-muted p-0 text-decoration-none"
                          onClick={() => copyText(m.content, "Answer")}
                        >
                          <i className="fa-regular fa-copy me-1"></i>Copy
                        </button>
                      )}
                    </div>
                    <AiText text={m.content} />
                  </div>
                ))}
                <div ref={chatEnd} />
              </div>
            )}
            <div className="d-flex flex-wrap gap-2 mb-3">
              {QUICK_QUESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={askMutation.isPending}
                  className="btn btn-sm btn-outline-custom rounded-pill"
                  onClick={() => submitQuestion(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              className="d-flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submitQuestion(question);
              }}
            >
              <input
                ref={askInputRef}
                type="text"
                className="form-control"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about this material…"
              />
              <button type="submit" className="btn btn-primary" disabled={askMutation.isPending || !question.trim()}>
                {askMutation.isPending ? (
                  <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                ) : (
                  <i className="fa-solid fa-paper-plane me-1"></i>
                )}
                Ask
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
