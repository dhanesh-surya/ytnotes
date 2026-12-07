const PHASES: Record<string, string> = {
  courses: "Phase 3–4 (course generator)",
  notes: "Phase 3 (AI notes)",
  flashcards: "Phase 4 (flashcards + spaced repetition)",
  quizzes: "Phase 4 (quiz generator)",
  tutor: "Phase 5 (RAG chat with citations)",
  research: "Phase 8 (research workspaces)",
  analytics: "Phase 6 (progress & mastery analytics)",
};

export function ComingSoon({ area }: { area: keyof typeof PHASES }) {
  return (
    <div className="d-flex align-items-center justify-content-center py-5">
      <div className="card text-center" style={{ maxWidth: "28rem" }}>
        <div className="card-body">
          <i className="fa-solid fa-screwdriver-wrench fs-1 text-muted mb-3 d-block"></i>
          <h5 className="card-title fw-semibold text-capitalize">{area}</h5>
          <p className="card-text text-muted">
            This module is planned for {PHASES[area] ?? "a later phase"}. The Phase 1 scaffold
            already wires auth, sources, transcript ingestion, background jobs and the AI service
            abstraction beneath it.
          </p>
          <small className="text-muted">
            Try the working slice: import a YouTube video from the dashboard.
          </small>
        </div>
      </div>
    </div>
  );
}
