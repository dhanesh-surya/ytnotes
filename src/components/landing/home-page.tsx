import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { HeroCanvas } from "@/components/landing/hero-canvas";
import { AosReveal } from "@/components/landing/aos-reveal";
import { InteractivePreview } from "@/components/landing/interactive-preview";
import { LogoutBanner } from "@/components/landing/logout-banner";

const STEPS = [
  {
    step: "01",
    icon: "fa-solid fa-cloud-arrow-up",
    title: "Add Any Learning Material",
    desc: "Paste a YouTube lecture URL or upload PDF, DOCX, and text documents—your study library stays organized in one place.",
  },
  {
    step: "02",
    icon: "fa-solid fa-microchip",
    title: "AI Extracts & Structures",
    desc: "Lumina transcribes videos, parses document pages, chunks key ideas, and builds semantic context automatically.",
  },
  {
    step: "03",
    icon: "fa-solid fa-graduation-cap",
    title: "Master Faster with Active Tools",
    desc: "Study with structured Notes, Short Notes, 3D Flashcards, Practice Quizzes, Deep Research, and a 24/7 AI Tutor.",
  },
];

const FEATURES = [
  {
    icon: "fa-brands fa-youtube",
    title: "YouTube & Document Ingestion",
    desc: "Import YouTube videos (with automatic captions or audio transcription) alongside PDFs, Word docs, and plain text.",
  },
  {
    icon: "fa-solid fa-book-open",
    title: "Smart Notes & Short Notes",
    desc: "Generate comprehensive study guides or crisp last-minute revision sheets tailored for exams.",
  },
  {
    icon: "fa-solid fa-layer-group",
    title: "Interactive Flashcards",
    desc: "Turn dense chapters into flip-ready Q&A decks so you can test recall anytime on desktop or mobile.",
  },
  {
    icon: "fa-solid fa-circle-check",
    title: "Practice Quizzes & Saved Qs",
    desc: "Auto-generated multiple-choice quizzes with instant explanations, plus bookmarking for tricky questions.",
  },
  {
    icon: "fa-solid fa-robot",
    title: "Personal AI Tutor",
    desc: "Ask follow-up questions in plain language and get answers grounded directly in your uploaded lectures and notes.",
  },
  {
    icon: "fa-solid fa-chart-line",
    title: "Courses, Portals & Analytics",
    desc: "Dedicated Student and Tutor portals with structured courses, programs, subjects, and learning progress analytics.",
  },
];

export function HomePage({
  signedIn,
  loggedOut = false,
}: {
  signedIn: boolean;
  loggedOut?: boolean;
}) {
  return (
    <div className="d-flex flex-column min-vh-100">
      {/* Sticky Glass Navbar */}
      <header className="glass-header sticky-top">
        <div className="container py-2 py-md-3 d-flex align-items-center justify-content-between gap-3">
          <Link href="/" className="d-flex align-items-center gap-2 text-decoration-none fw-bold">
            <span
              className="d-inline-flex align-items-center justify-content-center text-white"
              style={{
                width: "1.9rem",
                height: "1.9rem",
                fontSize: "0.95rem",
                fontWeight: 700,
                borderRadius: "0.55rem",
                background: "linear-gradient(135deg, var(--brand-grad-a), var(--brand-grad-b))",
                boxShadow: "0 2px 10px rgb(var(--brand-rgb) / 0.35)",
              }}
            >
              L
            </span>
            <span className="fw-bold fs-5 text-body" style={{ letterSpacing: "-0.02em" }}>
              Lumina
            </span>
          </Link>

          <nav className="d-none d-lg-flex align-items-center gap-4 small fw-medium">
            <a href="#demo" className="text-decoration-none text-secondary">
              Interactive Preview
            </a>
            <a href="#how-it-works" className="text-decoration-none text-secondary">
              How It Works
            </a>
            <a href="#features" className="text-decoration-none text-secondary">
              Features
            </a>
            <a href="#who-its-for" className="text-decoration-none text-secondary">
              Students &amp; Tutors
            </a>
          </nav>

          <div className="d-flex align-items-center gap-2">
            <ThemeToggle />
            {signedIn ? (
              <Link href="/dashboard" className="btn btn-primary btn-sm px-3">
                <i className="fa-solid fa-gauge-high me-1" /> Dashboard
              </Link>
            ) : (
              <>
                <Link href="/sign-in" className="btn btn-outline-custom btn-sm px-3 d-none d-sm-inline-flex">
                  Sign in
                </Link>
                <Link href="/sign-up" className="btn btn-primary btn-sm px-3">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-grow-1">
        {loggedOut && <LogoutBanner />}

        {/* Hero with Interactive 3D Canvas */}
        <section className="landing-hero-surface border-bottom">
          <HeroCanvas />

          <div className="container position-relative py-5" style={{ zIndex: 2, pointerEvents: "none" }}>
            <div className="row align-items-center py-lg-4">
              <div className="col-lg-7" style={{ pointerEvents: "auto" }}>
                <div className="mb-3">
                  <span className="badge badge-palette px-3 py-2">
                    <i className="fa-solid fa-sparkles me-1" /> AI Learning Workspace &amp; Student Portal
                  </span>
                </div>

                <h1 className="display-5 fw-bold mb-3" style={{ letterSpacing: "-0.03em", lineHeight: 1.12 }}>
                  Turn any video or document into your{" "}
                  <span className="text-gradient">personal AI tutor.</span>
                </h1>

                <p className="lead text-secondary mb-4" style={{ maxWidth: "38rem" }}>
                  Lumina helps students and educators transform YouTube lectures, PDFs, and study
                  notes into structured summaries, interactive flashcards, practice quizzes, and a
                  source-grounded AI tutor—all in one place.
                </p>

                <div className="d-flex flex-wrap gap-2 mb-4">
                  <Link
                    href={signedIn ? "/dashboard" : "/sign-up"}
                    className="btn btn-primary btn-lg px-4"
                  >
                    {signedIn ? "Open My Workspace" : "Start Learning Free"}{" "}
                    <i className="fa-solid fa-arrow-right ms-2" />
                  </Link>
                  <a href="#demo" className="btn btn-outline-custom btn-lg px-4">
                    <i className="fa-solid fa-play me-2 text-primary" /> Try Interactive Demo
                  </a>
                </div>

                <div className="d-flex flex-wrap gap-3 small text-secondary">
                  <span>
                    <i className="fa-brands fa-youtube text-danger me-1" /> YouTube Transcripts
                  </span>
                  <span>
                    <i className="fa-solid fa-file-pdf text-primary me-1" /> PDF &amp; DOCX
                  </span>
                  <span>
                    <i className="fa-solid fa-bolt text-warning me-1" /> Instant Quizzes &amp; Flashcards
                  </span>
                  <span>
                    <i className="fa-solid fa-hand-pointer text-info me-1" /> Move cursor or click 3D space
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Workspace Preview */}
        <section id="demo" className="py-5">
          <div className="container py-md-3">
            <AosReveal effect="fade-up" className="text-center mb-4">
              <span className="badge badge-palette mb-2">Live Portal Walkthrough</span>
              <h2 className="fw-bold mb-2" style={{ letterSpacing: "-0.02em" }}>
                See what Lumina builds from a single source
              </h2>
              <p className="text-secondary mx-auto mb-0" style={{ maxWidth: "38rem" }}>
                Pick a sample YouTube lecture or PDF textbook below and click through Notes,
                3D Flashcards, Practice Quizzes, and the AI Tutor.
              </p>
            </AosReveal>

            <AosReveal effect="zoom-in" delay={100}>
              <InteractivePreview />
            </AosReveal>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-5 border-top border-bottom" style={{ background: "var(--panel)" }}>
          <div className="container py-md-3">
            <AosReveal effect="fade-up" className="text-center mb-5">
              <span className="badge badge-palette mb-2">3 Simple Steps</span>
              <h2 className="fw-bold mb-2" style={{ letterSpacing: "-0.02em" }}>
                From raw content to exam-ready mastery
              </h2>
              <p className="text-secondary mx-auto mb-0" style={{ maxWidth: "36rem" }}>
                No manual copy-pasting. Upload once and unlock every study format in seconds.
              </p>
            </AosReveal>

            <div className="row g-4">
              {STEPS.map((s, idx) => (
                <div className="col-md-4" key={s.step}>
                  <AosReveal effect="fade-up" delay={idx * 120} className="h-100">
                    <div className="stat-card h-100 p-4">
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <div className="quick-action-icon">
                          <i className={s.icon} />
                        </div>
                        <span className="fw-bold text-gradient fs-4">{s.step}</span>
                      </div>
                      <h3 className="h5 fw-bold mb-2">{s.title}</h3>
                      <p className="text-secondary small mb-0">{s.desc}</p>
                    </div>
                  </AosReveal>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section id="features" className="py-5">
          <div className="container py-md-3">
            <AosReveal effect="fade-up" className="text-center mb-5">
              <span className="badge badge-palette mb-2">Portal Capabilities</span>
              <h2 className="fw-bold mb-2" style={{ letterSpacing: "-0.02em" }}>
                Everything students &amp; tutors need
              </h2>
              <p className="text-secondary mx-auto mb-0" style={{ maxWidth: "38rem" }}>
                Built as a complete learning companion—from quick lecture summaries to structured
                courses and progress tracking.
              </p>
            </AosReveal>

            <div className="row g-4">
              {FEATURES.map((f, idx) => (
                <div className="col-md-6 col-lg-4" key={f.title}>
                  <AosReveal effect="fade-up" delay={(idx % 3) * 100} className="h-100">
                    <div className="card card-hover-minimal h-100 p-4">
                      <div className="quick-action-icon mb-3">
                        <i className={f.icon} />
                      </div>
                      <h3 className="h5 fw-bold mb-2">{f.title}</h3>
                      <p className="text-secondary small mb-0">{f.desc}</p>
                    </div>
                  </AosReveal>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Students & Educators */}
        <section id="who-its-for" className="py-5 border-top" style={{ background: "var(--panel)" }}>
          <div className="container py-md-3">
            <div className="row g-4 align-items-stretch">
              <div className="col-lg-6">
                <AosReveal effect="fade-right" className="h-100">
                  <div className="card h-100 p-4 p-md-5">
                    <span className="badge badge-palette align-self-start mb-3">
                      <i className="fa-solid fa-user-graduate me-1" /> For Students
                    </span>
                    <h3 className="h4 fw-bold mb-3">Study smarter, not longer</h3>
                    <ul className="list-unstyled d-flex flex-column gap-2 text-secondary small mb-4">
                      <li>
                        <i className="fa-solid fa-check text-primary me-2" />
                        Turn 1-hour YouTube lectures into 3-minute structured notes &amp; short notes.
                      </li>
                      <li>
                        <i className="fa-solid fa-check text-primary me-2" />
                        Practice with auto-generated quizzes and bookmark hard questions for revision.
                      </li>
                      <li>
                        <i className="fa-solid fa-check text-primary me-2" />
                        Chat with your AI Tutor whenever a concept feels unclear.
                      </li>
                    </ul>
                    <Link href={signedIn ? "/student" : "/sign-up"} className="btn btn-outline-custom align-self-start mt-auto">
                      Explore Student Portal
                    </Link>
                  </div>
                </AosReveal>
              </div>

              <div className="col-lg-6">
                <AosReveal effect="fade-left" className="h-100">
                  <div className="card h-100 p-4 p-md-5">
                    <span className="badge badge-palette align-self-start mb-3">
                      <i className="fa-solid fa-chalkboard-user me-1" /> For Tutors &amp; Institutions
                    </span>
                    <h3 className="h4 fw-bold mb-3">Organize courses &amp; track progress</h3>
                    <ul className="list-unstyled d-flex flex-column gap-2 text-secondary small mb-4">
                      <li>
                        <i className="fa-solid fa-check text-primary me-2" />
                        Manage programs, departments, subjects, and curated course modules.
                      </li>
                      <li>
                        <i className="fa-solid fa-check text-primary me-2" />
                        Generate supplementary study packs, flashcards, and assessments in minutes.
                      </li>
                      <li>
                        <i className="fa-solid fa-check text-primary me-2" />
                        Monitor engagement and mastery across learners with built-in analytics.
                      </li>
                    </ul>
                    <Link href={signedIn ? "/tutor-portal" : "/sign-in"} className="btn btn-outline-custom align-self-start mt-auto">
                      Open Tutor Portal
                    </Link>
                  </div>
                </AosReveal>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-5">
          <div className="container">
            <AosReveal effect="zoom-in">
              <div className="bg-palette-gradient rounded-4 p-4 p-md-5 text-center shadow-lg">
                <h2 className="fw-bold mb-2">Ready to transform how you learn?</h2>
                <p className="mb-4 opacity-90 mx-auto" style={{ maxWidth: "34rem" }}>
                  Create your free Lumina workspace and turn your next lecture or textbook into
                  notes, flashcards, quizzes, and an AI tutor.
                </p>
                <div className="d-flex flex-wrap justify-content-center gap-2">
                  <Link
                    href={signedIn ? "/dashboard" : "/sign-up"}
                    className="btn btn-light fw-semibold px-4"
                  >
                    {signedIn ? "Go to Dashboard" : "Create Free Account"}
                  </Link>
                  {!signedIn && (
                    <Link href="/sign-in" className="btn btn-outline-light px-4">
                      Sign In
                    </Link>
                  )}
                </div>
              </div>
            </AosReveal>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-top py-4" style={{ background: "var(--panel)" }}>
        <div className="container d-flex flex-column flex-md-row align-items-center justify-content-between gap-3 small text-secondary">
          <div className="d-flex align-items-center gap-2">
            <span className="fw-semibold text-body">Lumina</span>
            <span>·</span>
            <span>AI Learning Workspace</span>
          </div>

          <div>
            Developed by{" "}
            <a
              href="https://dnstechsupport.com"
              target="_blank"
              rel="noopener noreferrer"
              className="fw-semibold text-decoration-none"
            >
              dnstechsupport.com
            </a>
          </div>

          <div className="d-flex align-items-center gap-3">
            <Link href="/sign-in" className="text-decoration-none text-secondary">
              Sign in
            </Link>
            <Link href="/sign-up" className="text-decoration-none text-secondary">
              Sign up
            </Link>
            <Link href="/dashboard" className="text-decoration-none text-secondary">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
