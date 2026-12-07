"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { listSources } from "@/features/sources/api";
import { generateNotes } from "@/features/notes/api";
import { generateCourse } from "@/features/courses/api";
import { generateQuiz } from "@/features/quizzes/api";
import { generateFlashcards } from "@/features/flashcards/api";
import { formatDuration } from "@/components/status-badge";
import type { CourseDifficulty, NoteStyle, DeckStyleDto, ApiSource } from "@/lib/dto";

type ContentLanguage = "en" | "hi";

export type GeneratorModule = "notes" | "courses" | "quizzes" | "flashcards";

type Option = { key: string; label: string; blurb: string };

const NOTE_STYLES: Option[] = [
  { key: "structured", label: "Structured", blurb: "Sections with clear headings and bullet takeaways" },
  { key: "outline", label: "Outline", blurb: "Hierarchical topic-and-subtopic study outline" },
  { key: "flashcard-friendly", label: "Flashcard-friendly", blurb: "Short Q&A-style facts for rapid recall" },
];

const DIFFICULTIES: Option[] = [
  { key: "beginner", label: "Beginner", blurb: "No prior knowledge assumed; defines core terms step by step" },
  { key: "intermediate", label: "Intermediate", blurb: "Focuses on deeper understanding and concept connections" },
  { key: "advanced", label: "Advanced", blurb: "Covers nuance, edge cases, and advanced applications" },
];

const DECK_STYLES: Option[] = [
  { key: "basic", label: "Basic", blurb: "Concise front/back recall cards" },
  { key: "detailed", label: "Detailed", blurb: "Richer explanations and examples on the back" },
  { key: "cloze", label: "Cloze (fill-in-blank)", blurb: "Fill-in-the-blank prompts for active recall" },
];

const LANGUAGES: { key: ContentLanguage; label: string; icon: string }[] = [
  { key: "en", label: "English", icon: "fa-solid fa-language" },
  { key: "hi", label: "हिन्दी", icon: "fa-solid fa-font" },
];

const CARD_COUNTS = [10, 20, 30, 40] as const;

const MODULES: Record<
  GeneratorModule,
  {
    title: string;
    blurb: string;
    action: string;
    optionsLabel: string;
    options: Option[];
    icon: string;
    run: (
      sourceId: string,
      option: string,
      language: ContentLanguage,
      count?: number
    ) => Promise<{ id: string }>;
  }
> = {
  notes: {
    title: "Create notes from a source",
    blurb: "Pick any processed source — its transcript or document text becomes structured study notes.",
    action: "Generate notes",
    optionsLabel: "Style",
    options: NOTE_STYLES,
    icon: "fa-regular fa-file",
    run: async (sourceId, option, language) => {
      const res = await generateNotes(sourceId, option as NoteStyle, language);
      return { id: res.note.id };
    },
  },
  courses: {
    title: "Create a course from a source",
    blurb: "Turn a processed source into a lesson-by-lesson course outline with learning objectives.",
    action: "Generate course",
    optionsLabel: "Difficulty",
    options: DIFFICULTIES,
    icon: "fa-solid fa-layer-group",
    run: async (sourceId, option, language) => {
      const res = await generateCourse(sourceId, option as CourseDifficulty, language);
      return { id: res.course.id };
    },
  },
  quizzes: {
    title: "Create a quiz from a source",
    blurb: "Generate MCQ, true/false, and short-answer questions from any processed source.",
    action: "Generate quiz",
    optionsLabel: "Difficulty",
    options: DIFFICULTIES,
    icon: "fa-solid fa-list-check",
    run: async (sourceId, option, language, questionCount = 8) => {
      const res = await generateQuiz(
        sourceId,
        option as CourseDifficulty,
        Math.min(Math.max(questionCount, 1), 30),
        language
      );
      return { id: res.quiz.id };
    },
  },
  flashcards: {
    title: "Create flashcards from a source",
    blurb: "Build a self-gradable spaced-repetition deck from any processed source.",
    action: "Generate flashcards",
    optionsLabel: "Style",
    options: DECK_STYLES,
    icon: "fa-solid fa-book",
    run: async (sourceId, option, language, cardCount = 20) => {
      const res = await generateFlashcards(sourceId, option as DeckStyleDto, cardCount, language);
      return { id: res.deck.id };
    },
  },
};

const ROUTES: Record<GeneratorModule, string> = {
  notes: "/notes",
  courses: "/courses",
  quizzes: "/quizzes",
  flashcards: "/flashcards",
};

function sourceMeta(s: ApiSource): string[] {
  const bits = [s.type.toUpperCase()];
  if (s.stats?.chunkCount) bits.push(`${s.stats.chunkCount} chunks`);
  if (s.type === "youtube" && s.durationSec) {
    const dur = formatDuration(s.durationSec);
    if (dur) bits.push(dur);
  }
  if (s.metadata?.pages) bits.push(`${s.metadata.pages} pages`);
  return bits;
}

function sourceTypeIcon(type: ApiSource["type"]): string {
  if (type === "youtube") return "fa-brands fa-youtube";
  if (type === "pdf") return "fa-regular fa-file-pdf";
  if (type === "docx") return "fa-regular fa-file-word";
  return "fa-regular fa-file-lines";
}

export function SourceGenerator({ module }: { module: GeneratorModule }) {
  const cfg = MODULES[module];
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [option, setOption] = useState<string>(cfg.options[0].key);
  const [language, setLanguage] = useState<ContentLanguage>("en");
  const [questionCount, setQuestionCount] = useState(8);
  const [cardCount, setCardCount] = useState(20);
  const [sourceSearch, setSourceSearch] = useState("");
  const [sourceTypeFilter, setSourceTypeFilter] = useState<"all" | "youtube" | "docs">("all");

  const sourcesQuery = useQuery({
    queryKey: ["sources-for-generation"],
    queryFn: () => listSources(50),
  });

  const ready = useMemo(
    () => (sourcesQuery.data?.items ?? []).filter((s) => s.status === "ready"),
    [sourcesQuery.data?.items]
  );

  const filteredSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    return ready.filter((s) => {
      if (sourceTypeFilter === "youtube" && s.type !== "youtube") return false;
      if (sourceTypeFilter === "docs" && s.type === "youtube") return false;
      if (q && !s.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [ready, sourceSearch, sourceTypeFilter]);

  const activeOption = cfg.options.find((o) => o.key === option);

  const mutation = useMutation({
    mutationFn: () =>
      cfg.run(
        selected!,
        option,
        language,
        module === "quizzes" ? questionCount : module === "flashcards" ? cardCount : undefined
      ),
    onSuccess: ({ id }) => {
      toast.success(`${cfg.action.replace("Generate ", "")} created`);
      router.push(`${ROUTES[module]}/${id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="card mb-4">
      <div className="card-body">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
          <h5 className="card-title fw-semibold d-flex align-items-center gap-2 mb-0">
            <i className={`${cfg.icon} text-primary`}></i> {cfg.title}
          </h5>
          {selected && (
            <Link href={`/sources/${selected}`} className="btn btn-sm btn-outline-custom">
              <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> Open source
            </Link>
          )}
        </div>
        <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
          {cfg.blurb}
        </p>

        {sourcesQuery.isPending && (
          <div className="placeholder-glow">
            <div className="placeholder col-12" style={{ height: "6rem" }}></div>
          </div>
        )}

        {sourcesQuery.data && ready.length === 0 && (
          <div className="border border-dashed rounded-3 p-4 mt-3">
            <p className="text-muted mb-2" style={{ fontSize: "0.875rem" }}>
              No processed sources yet — import and wait for processing to finish first.
            </p>
            <Link href="/sources/new" className="btn btn-outline-custom btn-sm">
              <i className="fa-solid fa-circle-plus me-1"></i> Add a source
            </Link>
          </div>
        )}

        {ready.length > 0 && (
          <>
            <div className="mt-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <p className="mb-0 fw-medium text-uppercase" style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}>
                  Source ({filteredSources.length}/{ready.length} ready)
                </p>
                {ready.length > 3 && (
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <div className="btn-group btn-group-sm" role="group" aria-label="Filter source type">
                      <button
                        type="button"
                        className={`btn ${sourceTypeFilter === "all" ? "btn-primary" : "btn-outline-custom"}`}
                        onClick={() => setSourceTypeFilter("all")}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        className={`btn ${sourceTypeFilter === "youtube" ? "btn-primary" : "btn-outline-custom"}`}
                        onClick={() => setSourceTypeFilter("youtube")}
                      >
                        Videos
                      </button>
                      <button
                        type="button"
                        className={`btn ${sourceTypeFilter === "docs" ? "btn-primary" : "btn-outline-custom"}`}
                        onClick={() => setSourceTypeFilter("docs")}
                      >
                        Docs
                      </button>
                    </div>
                    <input
                      type="search"
                      className="form-control form-control-sm"
                      style={{ width: "12rem" }}
                      placeholder="Filter sources…"
                      value={sourceSearch}
                      onChange={(e) => setSourceSearch(e.target.value)}
                    />
                  </div>
                )}
              </div>
              <div className="pe-1" style={{ maxHeight: "18rem", overflowY: "auto" }}>
                <div className="row g-2">
                  {filteredSources.map((s) => (
                    <div className="col-12 col-sm-6" key={s.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(s.id)}
                        className={`btn text-start p-3 w-100 border rounded-3 ${selected === s.id ? "border-primary bg-primary bg-opacity-10" : ""}`}
                      >
                        <div className="d-flex align-items-start gap-2">
                          <i className={`${sourceTypeIcon(s.type)} mt-1 text-muted`}></i>
                          <span className="min-w-0 flex-grow-1">
                            <span className="d-block text-truncate fw-medium">{s.title}</span>
                            <span className="d-flex flex-wrap gap-1 mt-1">
                              {sourceMeta(s).map((m) => (
                                <span key={m} className="badge bg-outline-secondary" style={{ fontSize: "0.625rem" }}>
                                  {m}
                                </span>
                              ))}
                            </span>
                          </span>
                        </div>
                      </button>
                    </div>
                  ))}
                  {filteredSources.length === 0 && (
                    <div className="col-12">
                      <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                        No ready sources match your filter.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <p className="mb-2 fw-medium text-uppercase" style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}>
                {cfg.optionsLabel}
              </p>
              <div className="d-flex flex-wrap gap-2">
                {cfg.options.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setOption(o.key)}
                    className={`btn btn-sm rounded-pill ${option === o.key ? "btn-primary" : "btn-outline-custom"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {activeOption && (
                <small className="text-muted d-block mt-1">{activeOption.blurb}</small>
              )}
            </div>

            {module === "quizzes" && (
              <div className="mt-3">
                <p className="mb-2 fw-medium text-uppercase" style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}>
                  Number of questions
                </p>
                <div className="d-flex align-items-center gap-3">
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="form-range"
                    style={{ maxWidth: "200px" }}
                  />
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={questionCount}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (v >= 1 && v <= 30) setQuestionCount(v);
                    }}
                    className="form-control form-control-sm"
                    style={{ width: "60px" }}
                  />
                </div>
              </div>
            )}

            {module === "flashcards" && (
              <div className="mt-3">
                <p className="mb-2 fw-medium text-uppercase" style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}>
                  Number of cards
                </p>
                <div className="d-flex flex-wrap gap-2">
                  {CARD_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCardCount(n)}
                      className={`btn btn-sm rounded-pill ${cardCount === n ? "btn-primary" : "btn-outline-custom"}`}
                    >
                      {n} cards
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3">
              <p className="mb-2 fw-medium text-uppercase" style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}>
                Language
              </p>
              <div className="d-flex flex-wrap gap-2">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => setLanguage(l.key)}
                    className={`btn btn-sm rounded-pill ${language === l.key ? "btn-primary" : "btn-outline-custom"}`}
                  >
                    <i className={`${l.icon} me-1`}></i>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              className="btn btn-primary mt-3"
              onClick={() => mutation.mutate()}
              disabled={!selected || mutation.isPending}
            >
              {mutation.isPending ? (
                <span className="spinner-border spinner-border-sm me-2" role="status"></span>
              ) : (
                <i className={`${cfg.icon} me-2`}></i>
              )}
              {cfg.action}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
