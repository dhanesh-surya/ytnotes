"use client";

import { useState } from "react";

type SourceKey = "youtube" | "pdf";
type TabKey = "notes" | "flashcards" | "quiz" | "tutor";

interface SampleSource {
  label: string;
  badge: string;
  icon: string;
  title: string;
  meta: string;
  summary: string;
  keyPoints: string[];
  flashcards: { front: string; back: string }[];
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  tutorPrompts: { q: string; a: string }[];
}

const SAMPLES: Record<SourceKey, SampleSource> = {
  youtube: {
    label: "YouTube Lecture",
    badge: "Video · 18m 40s",
    icon: "fa-brands fa-youtube text-danger",
    title: "How Neural Networks Learn (Backpropagation)",
    meta: "Auto-transcribed & chunked into 12 concepts",
    summary:
      "Neural networks learn by making a forward prediction, measuring error with a loss function, and propagating gradients backward using the chain rule to update weights.",
    keyPoints: [
      "Forward Pass: inputs multiply by weights and pass through activation functions (ReLU, Sigmoid).",
      "Loss Function: quantifies how far the prediction is from the true target.",
      "Backpropagation: applies the chain rule to compute each weight's contribution to error.",
      "Gradient Descent: nudges weights in the opposite direction of the gradient.",
    ],
    flashcards: [
      {
        front: "What is the role of the Loss Function in a neural network?",
        back: "It measures the error between the network's predicted output and the actual ground-truth target.",
      },
      {
        front: "Why is the chain rule essential to backpropagation?",
        back: "It decomposes the gradient of the loss with respect to each layer's weights across composed functions.",
      },
      {
        front: "What does the learning rate (η) control?",
        back: "The step size taken during gradient descent when updating weights—too large overshoots, too small converges slowly.",
      },
    ],
    quiz: {
      question: "During training, what happens immediately after computing the loss?",
      options: [
        "All weights are reset to random values",
        "Backpropagation computes gradients of the loss with respect to each weight",
        "The dataset is deleted from memory",
        "Activation functions are removed",
      ],
      correctIndex: 1,
      explanation:
        "Backpropagation uses the chain rule to compute gradients of the loss with respect to each weight so the optimizer can update them.",
    },
    tutorPrompts: [
      {
        q: "Explain backpropagation like I'm 12",
        a: "Imagine shooting a basketball and missing to the left. You check how much your wrist, elbow, and shoulder caused the miss, then adjust each slightly on the next shot. Backpropagation does that math for every weight in the network!",
      },
      {
        q: "Why do we need activation functions?",
        a: "Without non-linear activation functions like ReLU, stacking layers just collapses into a single linear equation—so the network couldn't learn curves, images, or language patterns.",
      },
    ],
  },
  pdf: {
    label: "PDF Textbook",
    badge: "Document · 14 pages",
    icon: "fa-solid fa-file-pdf text-primary",
    title: "Cellular Respiration & ATP Synthesis",
    meta: "Extracted & indexed by page",
    summary:
      "Cells convert glucose and oxygen into usable chemical energy (ATP) across three main stages: glycolysis in the cytosol, the citric acid cycle, and oxidative phosphorylation in mitochondria.",
    keyPoints: [
      "Glycolysis (Cytosol): splits 6-carbon glucose into two 3-carbon pyruvate molecules, yielding 2 net ATP + 2 NADH.",
      "Citric Acid Cycle (Matrix): oxidizes acetyl-CoA, releasing CO₂ and loading NADH & FADH₂.",
      "Electron Transport Chain (Inner Membrane): builds a proton gradient that drives ATP synthase.",
      "Total yield: roughly 30–32 ATP per glucose molecule under aerobic conditions.",
    ],
    flashcards: [
      {
        front: "Where does glycolysis take place in the cell?",
        back: "In the cytosol (cytoplasm), and it does not require oxygen.",
      },
      {
        front: "What drives ATP synthase during oxidative phosphorylation?",
        back: "The electrochemical proton (H⁺) gradient across the inner mitochondrial membrane (chemiosmosis).",
      },
      {
        front: "What is the final electron acceptor in the electron transport chain?",
        back: "Oxygen (O₂), which combines with electrons and protons to form water (H₂O).",
      },
    ],
    quiz: {
      question: "Which stage produces the largest share of ATP during aerobic respiration?",
      options: [
        "Glycolysis",
        "Fermentation",
        "Oxidative phosphorylation (ETC + ATP synthase)",
        "Pyruvate oxidation",
      ],
      correctIndex: 2,
      explanation:
        "Oxidative phosphorylation generates ~26–28 of the ~30–32 ATP produced per glucose molecule.",
    },
    tutorPrompts: [
      {
        q: "What happens if oxygen is missing?",
        a: "The electron transport chain stalls because oxygen isn't there to accept electrons. Cells fall back to glycolysis + fermentation to regenerate NAD⁺, yielding just 2 ATP per glucose.",
      },
      {
        q: "Give me a quick exam mnemonic for the 3 stages",
        a: "Remember 'Good Cells Energize': Glycolysis (cytosol) → Citric Acid Cycle (matrix) → Electron Transport Chain (inner membrane).",
      },
    ],
  },
};

export function InteractivePreview() {
  const [sourceKey, setSourceKey] = useState<SourceKey>("youtube");
  const [tab, setTab] = useState<TabKey>("notes");
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [tutorIdx, setTutorIdx] = useState(0);

  const sample = SAMPLES[sourceKey];
  const card = sample.flashcards[cardIdx];

  function switchSource(next: SourceKey) {
    setSourceKey(next);
    setCardIdx(0);
    setFlipped(false);
    setSelectedOpt(null);
    setTutorIdx(0);
  }

  return (
    <div className="card shadow-lg overflow-hidden">
      {/* Top window bar */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 px-md-4 py-3 border-bottom">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="badge badge-palette">
            <i className="fa-solid fa-wand-magic-sparkles me-1" /> Interactive Preview
          </span>
          <span className="text-secondary small d-none d-sm-inline">
            Switch sources &amp; try each study mode
          </span>
        </div>

        <div className="btn-group btn-group-sm" role="group" aria-label="Choose sample source">
          {(["youtube", "pdf"] as SourceKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => switchSource(key)}
              className={`btn ${sourceKey === key ? "btn-primary" : "btn-outline-custom"}`}
            >
              <i className={`${SAMPLES[key].icon} me-1`} />
              {SAMPLES[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Source banner + mode tabs */}
      <div className="px-3 px-md-4 pt-3 pb-2 border-bottom">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <div className="fw-semibold">{sample.title}</div>
            <div className="text-secondary small">{sample.meta}</div>
          </div>
          <span className="badge bg-outline-secondary">{sample.badge}</span>
        </div>

        <ul className="nav nav-pills gap-2 pb-2" role="tablist">
          {(
            [
              ["notes", "fa-solid fa-note-sticky", "Smart Notes"],
              ["flashcards", "fa-solid fa-layer-group", "Flashcards"],
              ["quiz", "fa-solid fa-circle-question", "Practice Quiz"],
              ["tutor", "fa-solid fa-robot", "AI Tutor"],
            ] as [TabKey, string, string][]
          ).map(([key, icon, label]) => (
            <li className="nav-item" key={key}>
              <button
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`btn btn-sm rounded-pill px-3 ${
                  tab === key ? "btn-primary" : "btn-outline-custom"
                }`}
              >
                <i className={`${icon} me-1`} /> {label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Tab Body */}
      <div className="p-3 p-md-4" style={{ minHeight: "270px" }}>
        {tab === "notes" && (
          <div className="fade-in">
            <p className="mb-3">{sample.summary}</p>
            <div className="small fw-semibold text-uppercase text-secondary mb-2" style={{ letterSpacing: "0.05em" }}>
              Key Takeaways
            </div>
            <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
              {sample.keyPoints.map((pt, i) => (
                <li key={i} className="d-flex align-items-start gap-2 small">
                  <i className="fa-solid fa-circle-check text-primary mt-1 flex-shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === "flashcards" && (
          <div className="fade-in">
            <div
              className={`flashcard-3d ${flipped ? "is-flipped" : ""}`}
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              aria-label="Flip flashcard"
            >
              <div className="flashcard-inner">
                <div className="flashcard-face">
                  <span className="badge badge-palette mb-2">Question · Click to flip</span>
                  <div className="fw-semibold fs-6">{card.front}</div>
                </div>
                <div className="flashcard-face flashcard-face-back">
                  <span className="badge bg-primary mb-2">Answer</span>
                  <div className="small fs-6">{card.back}</div>
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center justify-content-between mt-3">
              <button
                type="button"
                className="btn btn-sm btn-outline-custom"
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((i) => (i - 1 + sample.flashcards.length) % sample.flashcards.length);
                }}
              >
                <i className="fa-solid fa-arrow-left me-1" /> Previous
              </button>
              <span className="small text-secondary">
                Card {cardIdx + 1} of {sample.flashcards.length}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline-custom"
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((i) => (i + 1) % sample.flashcards.length);
                }}
              >
                Next <i className="fa-solid fa-arrow-right ms-1" />
              </button>
            </div>
          </div>
        )}

        {tab === "quiz" && (
          <div className="fade-in">
            <div className="fw-semibold mb-3">{sample.quiz.question}</div>
            <div className="d-flex flex-column gap-2">
              {sample.quiz.options.map((opt, idx) => {
                const answered = selectedOpt !== null;
                const isSelected = selectedOpt === idx;
                const isCorrect = idx === sample.quiz.correctIndex;
                let btnClass = "btn-outline-custom";
                if (answered) {
                  if (isCorrect) btnClass = "btn-success text-white";
                  else if (isSelected) btnClass = "btn-danger text-white";
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedOpt(idx)}
                    className={`btn option-btn ${btnClass} d-flex align-items-center justify-content-between gap-2`}
                  >
                    <span>{opt}</span>
                    {answered && isCorrect && <i className="fa-solid fa-check" />}
                    {answered && isSelected && !isCorrect && <i className="fa-solid fa-xmark" />}
                  </button>
                );
              })}
            </div>
            {selectedOpt !== null && (
              <div className="alert alert-info mt-3 mb-0 py-2 px-3 small">
                <i className="fa-solid fa-lightbulb me-1" /> {sample.quiz.explanation}
              </div>
            )}
          </div>
        )}

        {tab === "tutor" && (
          <div className="fade-in d-flex flex-column gap-3">
            <div className="d-flex flex-wrap gap-2">
              {sample.tutorPrompts.map((tp, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTutorIdx(idx)}
                  className={`btn btn-sm rounded-pill ${
                    tutorIdx === idx ? "btn-primary" : "btn-outline-custom"
                  }`}
                >
                  <i className="fa-regular fa-comment-dots me-1" />
                  {tp.q}
                </button>
              ))}
            </div>

            <div className="p-3 rounded-3 border" style={{ background: "var(--surface)" }}>
              <div className="small fw-semibold text-primary mb-1">
                <i className="fa-solid fa-robot me-1" /> Lumina AI Tutor
              </div>
              <p className="mb-0 small">{sample.tutorPrompts[tutorIdx].a}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
