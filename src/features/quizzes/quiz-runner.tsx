"use client";

import { useState } from "react";
import { SaveButton } from "@/components/save-button";
import { InlineText } from "@/components/ai-text";

interface QuizQuestionWithAnswer {
  question: string;
  type: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

interface QuizWithAnswers {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  description: string;
  questions: QuizQuestionWithAnswer[];
  score?: {
    correct: number;
    total: number;
    percentage: number;
    submittedAt: string;
  } | null;
  createdAt: string;
}

interface QuestionState {
  selected: string | null;
  revealed: boolean;
}

export function QuizRunner({ quiz }: { quiz: QuizWithAnswers }) {
  const [states, setStates] = useState<QuestionState[]>(
    quiz.questions.map(() => ({ selected: null, revealed: false }))
  );

  const answeredCount = states.filter((s) => s.selected !== null).length;
  const correctCount = states.filter((s, i) => s.selected === quiz.questions[i].correctAnswer).length;

  const handleSelect = (questionIndex: number, option: string) => {
    if (states[questionIndex].revealed) return;

    setStates((prev) => {
      const next = [...prev];
      next[questionIndex] = { selected: option, revealed: true };
      return next;
    });
  };

  const allRevealed = states.every((s) => s.revealed);

  return (
    <div>
      {/* Score Summary */}
      <div className="card mb-4 border-primary">
        <div className="card-body">
          <div className="d-flex align-items-center justify-content-between">
            <span className="fw-semibold">Progress</span>
            <span className="fw-bold" style={{ fontSize: "1.25rem" }}>
              {answeredCount}/{quiz.questions.length}
            </span>
          </div>
          <div className="progress mt-2" style={{ height: "0.5rem" }}>
            <div
              className="progress-bar"
              role="progressbar"
              style={{ width: `${(answeredCount / quiz.questions.length) * 100}%` }}
            ></div>
          </div>
          {allRevealed && (
            <div className="mt-3 pt-3 border-top">
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                <span className="fw-semibold text-success">
                  <i className="fa-solid fa-circle-check me-2"></i>
                  Score: {correctCount}/{quiz.questions.length} ({Math.round((correctCount / quiz.questions.length) * 100)}%)
                </span>
                <button
                  className="btn btn-outline-custom btn-sm"
                  onClick={() => setStates(quiz.questions.map(() => ({ selected: null, revealed: false })))}
                >
                  <i className="fa-solid fa-rotate me-1"></i> Retake
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Questions */}
      {quiz.questions.map((q, i) => {
        const state = states[i];
        const isCorrect = state.selected === q.correctAnswer;

        return (
          <div
            key={i}
            className={`card mb-3 ${state.revealed ? (isCorrect ? "border-success" : "border-danger") : ""}`}
          >
            <div className="card-body">
              <div className="d-flex align-items-start justify-content-between flex-wrap gap-2">
                <h6 className="card-title fw-semibold d-flex align-items-start gap-2 mb-0 flex-grow-1">
                  <span
                    className={`d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold ${
                      state.revealed
                        ? isCorrect
                          ? "bg-success bg-opacity-10 text-success"
                          : "bg-danger bg-opacity-10 text-danger"
                        : "bg-primary bg-opacity-10 text-primary"
                    }`}
                    style={{ width: "1.5rem", height: "1.5rem", fontSize: "0.75rem", flexShrink: 0 }}
                  >
                    {state.revealed ? (
                      isCorrect ? (
                        <i className="fa-solid fa-check"></i>
                      ) : (
                        <i className="fa-solid fa-xmark"></i>
                      )
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span><InlineText text={q.question} /></span>
                </h6>

                {/* Save Button */}
                <div className="ms-auto flex-shrink-0">
                  <SaveButton
                    question={q.question}
                    type={q.type}
                    options={q.options}
                    correctAnswer={q.correctAnswer}
                    explanation={q.explanation}
                    sourceId={quiz.sourceId}
                    quizId={quiz.id}
                  />
                </div>
              </div>

              <div className="mt-3">
                <div className="d-flex flex-column flex-sm-row flex-sm-wrap gap-2">
                  {q.options.map((opt) => {
                    const isSelected = state.selected === opt;
                    const isCorrectOption = opt === q.correctAnswer;
                    const showCorrectHighlight = state.revealed && isCorrectOption;
                    const showWrongHighlight = state.revealed && isSelected && !isCorrectOption;

                    return (
                      <button
                        key={opt}
                        onClick={() => handleSelect(i, opt)}
                        disabled={state.revealed}
                        className={`btn btn-sm option-btn ${
                          showCorrectHighlight
                            ? "btn-success"
                            : showWrongHighlight
                            ? "btn-danger"
                            : isSelected
                            ? "btn-primary"
                            : "btn-outline-custom"
                        }`}
                        style={{
                          opacity: state.revealed && !isCorrectOption && !isSelected ? 0.5 : 1,
                        }}
                      >
                        <InlineText text={opt} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Explanation */}
              {state.revealed && q.explanation && (
                <div
                  className="mt-3 p-3 rounded-3"
                  style={{
                    backgroundColor: isCorrect ? "rgba(25, 135, 84, 0.08)" : "rgba(220, 53, 69, 0.08)",
                    animation: "fadeIn 0.3s ease",
                  }}
                >
                  <div className="d-flex align-items-start gap-2">
                    <i
                      className={`bi ${
                        isCorrect ? "fa-solid fa-circle-check text-success" : "fa-solid fa-circle-xmark text-danger"
                      } mt-1`}
                    ></i>
                    <div>
                      <p className="fw-medium mb-1" style={{ fontSize: "0.875rem" }}>
                        {isCorrect ? "Correct!" : "Incorrect"}
                      </p>
                      <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                        <InlineText text={q.explanation} />
                      </p>
                      {!isCorrect && (
                        <p className="text-success mb-0 mt-1" style={{ fontSize: "0.875rem" }}>
                          <strong>Correct answer:</strong> <InlineText text={q.correctAnswer} />
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-5px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
