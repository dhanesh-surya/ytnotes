"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  listTutorSessions,
  createTutorSession,
  updateTutorSession,
  sendTutorMessage,
  deleteTutorSession,
} from "@/features/tutor/api";
import { listSources } from "@/features/sources/api";
import { AiText } from "@/components/ai-text";
import type { ApiTutorSession, CitationDto, TutorModeDto } from "@/lib/dto";

const MODE_OPTIONS: { value: TutorModeDto; label: string; hint: string; icon: string }[] = [
  { value: "explain", label: "Explain", hint: "Clear step-by-step explanations", icon: "fa-solid fa-lightbulb" },
  { value: "socratic", label: "Socratic", hint: "Guides you with questions & hints", icon: "fa-solid fa-compass" },
  { value: "exam", label: "Exam Prep", hint: "Definitions, formulas & testable facts", icon: "fa-solid fa-graduation-cap" },
  { value: "concise", label: "Concise", hint: "Short, high-signal bullet answers", icon: "fa-solid fa-bolt" },
];

const STARTER_PROMPTS = [
  "Summarize the core ideas of this material.",
  "What are the most important terms and definitions here?",
  "Explain the hardest concept in simple terms.",
  "Quiz me with 3 questions to check my understanding.",
];

const FOLLOWUP_PROMPTS = [
  "Explain that simpler",
  "Give a concrete example",
  "Quiz me on this",
];

function refToSeconds(ref: string): number | null {
  const m = ref.match(/video\s+(\d{1,2}(?::\d{2}){1,2})/);
  if (!m) return null;
  const parts = m[1].split(":").map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function CitationChip({
  c,
  videoId,
  expanded,
  onToggleQuote,
}: {
  c: CitationDto;
  videoId?: string;
  expanded: boolean;
  onToggleQuote: () => void;
}) {
  const secs = videoId ? refToSeconds(c.ref) : null;
  const title = c.quote ? `“${c.quote}”` : c.ref;

  return (
    <span className="d-inline-flex align-items-center gap-1">
      {secs != null && videoId ? (
        <a
          href={`https://youtu.be/${videoId}?t=${secs}`}
          target="_blank"
          rel="noreferrer"
          title={title}
          className="badge border text-body-secondary bg-body-tertiary text-decoration-none"
          style={{ fontSize: "0.72rem", fontWeight: 500 }}
        >
          <i className="fa-brands fa-youtube text-danger me-1"></i>
          {c.ref}
        </a>
      ) : (
        <button
          type="button"
          onClick={onToggleQuote}
          title={title}
          className={`badge border text-decoration-none ${
            expanded ? "text-bg-primary border-primary" : "text-body-secondary bg-body-tertiary"
          }`}
          style={{ fontSize: "0.72rem", fontWeight: 500, cursor: c.quote ? "pointer" : "default" }}
        >
          <i className="fa-solid fa-quote-left me-1"></i>
          {c.ref}
        </button>
      )}
    </span>
  );
}

export function TutorWorkspace({
  initialSourceId,
  initialSessionId,
}: {
  initialSourceId?: string;
  initialSessionId?: string;
} = {}) {
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(initialSessionId ?? null);
  const [question, setQuestion] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState("");
  const [sessionFilter, setSessionFilter] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [expandedQuoteKey, setExpandedQuoteKey] = useState<string | null>(null);
  const autoInitRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  const sessionsQuery = useQuery({
    queryKey: ["tutor-sessions"],
    queryFn: () => listTutorSessions(),
  });

  const sourcesQuery = useQuery({
    queryKey: ["sources-for-generation"],
    queryFn: () => listSources(50),
  });

  const readySources = useMemo(
    () => (sourcesQuery.data?.items ?? []).filter((s) => s.status === "ready"),
    [sourcesQuery.data]
  );

  const filteredSources = useMemo(() => {
    const q = sourceFilter.trim().toLowerCase();
    if (!q) return readySources;
    return readySources.filter((s) => s.title.toLowerCase().includes(q));
  }, [readySources, sourceFilter]);

  const sessions = useMemo(() => sessionsQuery.data?.items ?? [], [sessionsQuery.data]);
  const filteredSessions = useMemo(() => {
    const q = sessionFilter.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.title.toLowerCase().includes(q));
  }, [sessions, sessionFilter]);

  const active =
    sessions.find((s) => s.id === activeId) ??
    (initialSourceId ? sessions.find((s) => s.sourceId === initialSourceId) : undefined) ??
    sessions[0];
  const activeSource = active
    ? sourcesQuery.data?.items.find((s) => s.id === active.sourceId)
    : undefined;
  const activeVideoId = activeSource?.videoId;

  const createMutation = useMutation({
    mutationFn: (sourceId: string) => createTutorSession(sourceId),
    onSuccess: ({ session }) => {
      setActiveId(session.id);
      setPickerOpen(false);
      setSourceFilter("");
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
    },
    onError: (err) => toast.error(err.message),
  });

  // Handle ?sourceId=... deep link from a source page when no session exists yet
  useEffect(() => {
    if (autoInitRef.current || !initialSourceId || sessionsQuery.isPending || sourcesQuery.isPending) {
      return;
    }
    const existing = sessions.find((s) => s.sourceId === initialSourceId);
    if (existing) {
      autoInitRef.current = true;
      return;
    }
    const sourceReady = readySources.some((s) => s.id === initialSourceId);
    if (sourceReady && !createMutation.isPending) {
      autoInitRef.current = true;
      createMutation.mutate(initialSourceId);
    }
  }, [initialSourceId, sessions, readySources, sessionsQuery.isPending, sourcesQuery.isPending, createMutation]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length, pendingQuestion]);

  const updateSessionInCache = (session: ApiTutorSession) => {
    qc.setQueryData(
      ["tutor-sessions"],
      (prev: { items: ApiTutorSession[]; total: number } | undefined) => {
        const items = prev?.items ?? [];
        const idx = items.findIndex((s) => s.id === session.id);
        if (idx === -1) return { items: [session, ...items], total: items.length + 1 };
        const next = [...items];
        next[idx] = session;
        return { items: next, total: items.length };
      }
    );
  };

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: { title?: string; mode?: TutorModeDto; language?: "en" | "hi"; clearMessages?: boolean };
    }) => updateTutorSession(id, patch),
    onSuccess: ({ session }, vars) => {
      updateSessionInCache(session);
      setEditingId(null);
      if (vars.patch.clearMessages) toast.success("Chat cleared");
    },
    onError: (err) => toast.error(err.message),
  });

  const sendMutation = useMutation({
    mutationFn: ({ sessionId, q }: { sessionId: string; q: string }) =>
      sendTutorMessage(sessionId, q),
    onMutate: ({ q }) => {
      setPendingQuestion(q);
      setQuestion("");
    },
    onSuccess: ({ session }) => {
      setPendingQuestion(null);
      setExpandedQuoteKey(null);
      updateSessionInCache(session);
    },
    onError: (err, vars) => {
      setPendingQuestion(null);
      setQuestion(vars.q);
      toast.error(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTutorSession(id),
    onSuccess: (_r, id) => {
      if (activeId === id) setActiveId(null);
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
      toast.success("Chat deleted");
    },
    onError: () => toast.error("Failed to delete chat"),
  });

  const messages = active?.messages ?? [];
  const activeMode = active?.mode ?? "explain";
  const activeLanguage = active?.language ?? "en";

  const submitQuestion = (raw: string) => {
    const q = raw.trim();
    if (!q || !active || sendMutation.isPending) return;
    sendMutation.mutate({ sessionId: active.id, q });
  };

  const copyAnswer = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Could not copy text");
    }
  };

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1>
          <i className="fa-solid fa-message me-2"></i>AI Tutor
        </h1>
        <p className="text-muted mb-0">
          Ask questions about any processed source. Answers are grounded in the material and cite
          the exact moment or page they came from.
        </p>
      </div>

      <div className="row g-3">
        {/* Sessions sidebar */}
        <div className="col-12 col-lg-4">
          <div className="card mb-3">
            <div className="card-body">
              <button
                type="button"
                className="btn btn-primary btn-sm w-100"
                onClick={() => setPickerOpen((v) => !v)}
                disabled={readySources.length === 0}
                title={readySources.length === 0 ? "Import and process a source first" : undefined}
              >
                <i className={`fa-solid ${pickerOpen ? "fa-xmark" : "fa-circle-plus"} me-1`}></i>
                {pickerOpen ? "Close source picker" : "New chat"}
              </button>
              {readySources.length === 0 && !sourcesQuery.isPending && (
                <p className="text-muted mt-2 mb-0" style={{ fontSize: "0.75rem" }}>
                  No processed sources yet.{" "}
                  <Link href="/sources/new" className="text-decoration-none">
                    Add one
                  </Link>
                  .
                </p>
              )}
              {pickerOpen && readySources.length > 0 && (
                <div className="mt-3 fade-in">
                  <p
                    className="fw-medium text-uppercase mb-2 text-muted"
                    style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}
                  >
                    Choose a source
                  </p>
                  {readySources.length > 4 && (
                    <input
                      type="search"
                      className="form-control form-control-sm mb-2"
                      placeholder="Filter sources…"
                      value={sourceFilter}
                      onChange={(e) => setSourceFilter(e.target.value)}
                    />
                  )}
                  <div className="d-flex flex-column gap-2" style={{ maxHeight: "16rem", overflowY: "auto" }}>
                    {filteredSources.length === 0 ? (
                      <p className="text-muted mb-0 small">No matching sources.</p>
                    ) : (
                      filteredSources.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="btn btn-sm text-start border rounded-3 d-flex align-items-center gap-2"
                          onClick={() => createMutation.mutate(s.id)}
                          disabled={createMutation.isPending}
                        >
                          <i
                            className={`${
                              s.type === "youtube"
                                ? "fa-brands fa-youtube text-danger"
                                : "fa-regular fa-file-lines text-primary"
                            } flex-shrink-0`}
                          ></i>
                          <span className="text-truncate" style={{ minWidth: 0 }}>
                            {s.title}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-body p-2">
              {sessions.length > 4 && (
                <div className="px-1 pb-2">
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    placeholder="Search chats…"
                    value={sessionFilter}
                    onChange={(e) => setSessionFilter(e.target.value)}
                  />
                </div>
              )}
              {sessionsQuery.isPending && <p className="text-muted p-2 mb-0">Loading chats…</p>}
              {sessionsQuery.data && sessions.length === 0 && (
                <p className="text-muted p-2 mb-0" style={{ fontSize: "0.875rem" }}>
                  No chats yet. Start one above.
                </p>
              )}
              {filteredSessions.map((s) => {
                const isSelected = active?.id === s.id;
                const isEditing = editingId === s.id;
                return (
                  <div
                    key={s.id}
                    className={`d-flex align-items-center gap-2 p-2 rounded-3 mb-1 ${
                      isSelected ? "bg-primary bg-opacity-10" : ""
                    }`}
                    role="button"
                    onClick={() => {
                      if (!isEditing) setActiveId(s.id);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <i className="fa-solid fa-comment-dots text-muted flex-shrink-0"></i>
                    {isEditing ? (
                      <form
                        className="d-flex flex-grow-1 gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = editingTitle.trim();
                          if (trimmed && trimmed !== s.title) {
                            updateMutation.mutate({ id: s.id, patch: { title: trimmed } });
                          } else {
                            setEditingId(null);
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          autoFocus
                        />
                        <button type="submit" className="btn btn-sm btn-primary px-2" title="Save title">
                          <i className="fa-solid fa-check"></i>
                        </button>
                      </form>
                    ) : (
                      <>
                        <span className="flex-grow-1 text-truncate" style={{ fontSize: "0.875rem", minWidth: 0 }}>
                          {s.title}
                        </span>
                        <span className="text-muted flex-shrink-0" style={{ fontSize: "0.6875rem" }}>
                          {s.messages.length}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm border-0 p-1 text-muted flex-shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(s.id);
                            setEditingTitle(s.title);
                          }}
                          title="Rename chat"
                        >
                          <i className="fa-solid fa-pen" style={{ fontSize: "0.7rem" }}></i>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm border-0 p-1 text-muted flex-shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMutation.mutate(s.id);
                          }}
                          title="Delete chat"
                        >
                          <i className="fa-solid fa-trash" style={{ fontSize: "0.75rem" }}></i>
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Chat thread */}
        <div className="col-12 col-lg-8">
          <div className="card">
            <div className="card-body d-flex flex-column" style={{ minHeight: "34rem" }}>
              {!active ? (
                <div className="text-center text-muted my-auto py-5">
                  <i className="fa-solid fa-message" style={{ fontSize: "2.5rem" }}></i>
                  <p className="mt-3 mb-2">Pick a chat or start a new one to begin.</p>
                  {readySources.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm mt-1"
                      onClick={() => setPickerOpen(true)}
                    >
                      <i className="fa-solid fa-circle-plus me-1"></i> Choose a source
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Chat header */}
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 mb-3 border-bottom">
                    <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                      <i
                        className={`${
                          activeSource?.type === "youtube"
                            ? "fa-brands fa-youtube text-danger"
                            : "fa-regular fa-file-lines text-primary"
                        }`}
                      ></i>
                      <div style={{ minWidth: 0 }}>
                        <div className="fw-semibold text-truncate" style={{ maxWidth: "22rem" }}>
                          {active.title}
                        </div>
                        <Link
                          href={`/sources/${active.sourceId}`}
                          className="text-muted text-decoration-none"
                          style={{ fontSize: "0.75rem" }}
                        >
                          <i className="fa-solid fa-arrow-up-right-from-square me-1"></i>
                          View source material
                        </Link>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <select
                        aria-label="Tutor mode"
                        className="form-select form-select-sm"
                        style={{ width: "auto" }}
                        value={activeMode}
                        disabled={updateMutation.isPending || sendMutation.isPending}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: active.id,
                            patch: { mode: e.target.value as TutorModeDto },
                          })
                        }
                        title={MODE_OPTIONS.find((m) => m.value === activeMode)?.hint}
                      >
                        {MODE_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>
                            Mode: {m.label}
                          </option>
                        ))}
                      </select>

                      <div className="btn-group btn-group-sm" role="group" aria-label="Language">
                        <button
                          type="button"
                          className={`btn ${activeLanguage === "en" ? "btn-primary" : "btn-outline-secondary"}`}
                          disabled={updateMutation.isPending || sendMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({ id: active.id, patch: { language: "en" } })
                          }
                        >
                          EN
                        </button>
                        <button
                          type="button"
                          className={`btn ${activeLanguage === "hi" ? "btn-primary" : "btn-outline-secondary"}`}
                          disabled={updateMutation.isPending || sendMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({ id: active.id, patch: { language: "hi" } })
                          }
                        >
                          HI
                        </button>
                      </div>

                      {messages.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          disabled={updateMutation.isPending || sendMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({ id: active.id, patch: { clearMessages: true } })
                          }
                          title="Clear conversation history"
                        >
                          <i className="fa-solid fa-broom me-1"></i>Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="flex-grow-1 pe-1" style={{ overflowY: "auto", maxHeight: "58vh" }}>
                    {messages.length === 0 && !pendingQuestion && (
                      <div className="py-3">
                        <p className="text-muted mb-3" style={{ fontSize: "0.875rem" }}>
                          Ask anything about <span className="fw-medium">{active.title}</span>, or
                          start with a suggested prompt:
                        </p>
                        <div className="d-flex flex-wrap gap-2">
                          {STARTER_PROMPTS.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              className="btn btn-sm btn-outline-secondary text-start rounded-3"
                              onClick={() => submitQuestion(prompt)}
                              disabled={sendMutation.isPending}
                            >
                              <i className="fa-regular fa-sparkles me-1"></i>
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {messages.map((m, i) => {
                      const isLastAssistant =
                        m.role === "assistant" && i === messages.length - 1 && !pendingQuestion;
                      return (
                        <div key={i} className={`mb-3 ${m.role === "user" ? "ms-5" : "me-4"}`}>
                          <div
                            className={`rounded-3 p-3 ${
                              m.role === "user" ? "bg-primary bg-opacity-10" : "border"
                            }`}
                            style={{ fontSize: "0.9375rem", lineHeight: "1.6" }}
                          >
                            <div className="d-flex justify-content-between align-items-center mb-1">
                              <span className="text-muted fw-medium" style={{ fontSize: "0.72rem" }}>
                                {m.role === "user" ? "You" : "Lumina Tutor"}
                              </span>
                              {m.role === "assistant" && (
                                <button
                                  type="button"
                                  className="btn btn-sm border-0 p-0 text-muted"
                                  onClick={() => copyAnswer(m.content)}
                                  title="Copy answer"
                                >
                                  <i className="fa-regular fa-copy" style={{ fontSize: "0.75rem" }}></i>
                                </button>
                              )}
                            </div>
                            <AiText text={m.content} />
                          </div>

                          {m.citations && m.citations.length > 0 && (
                            <div className="mt-2">
                              <div className="d-flex flex-wrap gap-1">
                                {m.citations.map((c, j) => {
                                  const qKey = `${i}-${j}`;
                                  return (
                                    <CitationChip
                                      key={j}
                                      c={c}
                                      videoId={activeVideoId}
                                      expanded={expandedQuoteKey === qKey}
                                      onToggleQuote={() =>
                                        setExpandedQuoteKey((prev) => (prev === qKey ? null : qKey))
                                      }
                                    />
                                  );
                                })}
                              </div>
                              {expandedQuoteKey?.startsWith(`${i}-`) && (() => {
                                const idx = Number(expandedQuoteKey.split("-")[1]);
                                const cited = m.citations[idx];
                                if (!cited?.quote) return null;
                                return (
                                  <div
                                    className="mt-2 p-2 rounded-2 border bg-body-tertiary text-muted"
                                    style={{ fontSize: "0.8rem" }}
                                  >
                                    <span className="fw-semibold text-body">{cited.ref}:</span>{" "}
                                    “{cited.quote}”
                                  </div>
                                );
                              })()}
                            </div>
                          )}

                          {isLastAssistant && (
                            <div className="d-flex flex-wrap gap-1 mt-2">
                              {FOLLOWUP_PROMPTS.map((fp) => (
                                <button
                                  key={fp}
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary py-0 px-2 rounded-pill"
                                  style={{ fontSize: "0.75rem" }}
                                  onClick={() => submitQuestion(fp)}
                                >
                                  {fp}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {pendingQuestion && (
                      <>
                        <div className="mb-3 ms-5">
                          <div
                            className="rounded-3 p-3 bg-primary bg-opacity-10"
                            style={{ fontSize: "0.9375rem", lineHeight: "1.6" }}
                          >
                            <div className="text-muted fw-medium mb-1" style={{ fontSize: "0.72rem" }}>
                              You
                            </div>
                            <AiText text={pendingQuestion} />
                          </div>
                        </div>
                        <div className="mb-3 me-4">
                          <div
                            className="rounded-3 p-3 border d-inline-flex align-items-center gap-2 text-muted"
                            style={{ fontSize: "0.875rem" }}
                          >
                            <span className="spinner-border spinner-border-sm" role="status"></span>
                            Thinking…
                          </div>
                        </div>
                      </>
                    )}
                    <div ref={endRef} />
                  </div>

                  {/* Composer */}
                  <form
                    className="mt-3 pt-3 border-top"
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitQuestion(question);
                    }}
                  >
                    <div className="d-flex gap-2 align-items-end">
                      <textarea
                        rows={2}
                        className="form-control"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            submitQuestion(question);
                          }
                        }}
                        placeholder="Ask the tutor… (Enter to send, Shift+Enter for new line)"
                        disabled={sendMutation.isPending}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={sendMutation.isPending || question.trim().length < 2}
                      >
                        {sendMutation.isPending ? (
                          <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                        ) : (
                          <i className="fa-solid fa-paper-plane me-1"></i>
                        )}
                        Ask
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
