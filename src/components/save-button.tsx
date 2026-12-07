"use client";

import { useState } from "react";
import { toast } from "sonner";
import { saveQuestion, deleteSavedQuestion } from "@/features/saved-questions/api";

interface SaveButtonProps {
  question: string;
  type: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  sourceId?: string;
  quizId?: string;
  language?: string;
  initialLabels?: string[];
  savedId?: string;
  onSaved?: (id: string) => void;
  onDeleted?: () => void;
}

export function SaveButton({
  question,
  type,
  options,
  correctAnswer,
  explanation,
  sourceId,
  quizId,
  language = "en",
  initialLabels = [],
  savedId,
  onSaved,
  onDeleted,
}: SaveButtonProps) {
  const [isSaved, setIsSaved] = useState(!!savedId);
  const [currentId, setCurrentId] = useState(savedId);
  const [showLabelInput, setShowLabelInput] = useState(false);
  const [customLabel, setCustomLabel] = useState("");
  const [labels, setLabels] = useState<string[]>(initialLabels);
  const [busy, setBusy] = useState(false);

  const PRESET_LABELS = ["important", "review", "exam", "difficult"];

  async function handleSave() {
    if (isSaved && currentId) {
      // Unsave
      setBusy(true);
      try {
        await deleteSavedQuestion(currentId);
        setIsSaved(false);
        setCurrentId(undefined);
        setLabels([]);
        toast.success("Removed from saved questions");
        onDeleted?.();
      } catch {
        toast.error("Failed to remove");
      } finally {
        setBusy(false);
      }
    } else {
      // Save with labels
      setBusy(true);
      try {
        const res = await saveQuestion({
          question,
          type,
          options,
          correctAnswer,
          explanation,
          sourceId,
          quizId,
          language,
          labels,
        });
        setIsSaved(true);
        setCurrentId(res.saved.id);
        toast.success("Question saved!");
        onSaved?.(res.saved.id);
      } catch {
        toast.error("Failed to save question");
      } finally {
        setBusy(false);
      }
    }
  }

  async function addLabel(label: string) {
    if (!label.trim() || labels.includes(label.trim())) return;
    const newLabels = [...labels, label.trim()];
    setLabels(newLabels);

    if (isSaved && currentId) {
      try {
        await deleteSavedQuestion(currentId);
        const res = await saveQuestion({
          question,
          type,
          options,
          correctAnswer,
          explanation,
          sourceId,
          quizId,
          language,
          labels: newLabels,
        });
        setCurrentId(res.saved.id);
      } catch {
        toast.error("Failed to update labels");
      }
    }
    setCustomLabel("");
    setShowLabelInput(false);
  }

  return (
    <div className="d-flex flex-wrap align-items-center gap-2">
      <div className="d-flex align-items-center gap-1">
        <button
          className={`btn btn-sm ${isSaved ? "btn-warning" : "btn-outline-custom"}`}
          onClick={handleSave}
          disabled={busy}
          title={isSaved ? "Remove from saved" : "Save question"}
        >
          {busy ? (
            <span className="spinner-border spinner-border-sm" role="status"></span>
          ) : (
            <i className={isSaved ? "fa-solid fa-bookmark" : "fa-regular fa-bookmark"}></i>
          )}
        </button>

        <button
          className="btn btn-sm btn-outline-custom"
          onClick={() => setShowLabelInput(!showLabelInput)}
          title="Manage labels"
        >
          <i className="fa-solid fa-tags"></i>
        </button>

        {labels.length > 0 && !showLabelInput && (
          <span className="badge bg-outline-secondary" style={{ fontSize: "0.625rem" }}>
            {labels.join(", ")}
          </span>
        )}
      </div>

      {showLabelInput && (
        <div
          className="w-100 flex-shrink-0 border rounded-3 p-3 fade-in"
          style={{ background: "var(--bs-body-bg)" }}
        >
          <small className="fw-medium d-block mb-2">Labels</small>
          <div className="d-flex flex-wrap gap-1 mb-2">
            {labels.map((l) => (
              <span key={l} className="badge bg-primary d-flex align-items-center gap-1">
                {l}
                <button
                  type="button"
                  className="btn btn-link p-0 text-white text-decoration-none"
                  style={{ fontSize: "0.625rem", lineHeight: 1 }}
                  onClick={() => setLabels(labels.filter((x) => x !== l))}
                >
                  ×
                </button>
              </span>
            ))}
            {labels.length === 0 && (
              <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                No labels yet
              </span>
            )}
          </div>
          <div className="d-flex flex-wrap gap-1 mb-2">
            {PRESET_LABELS.filter((l) => !labels.includes(l)).map((l) => (
              <button
                key={l}
                type="button"
                className="btn btn-sm btn-outline-custom rounded-pill"
                style={{ fontSize: "0.625rem" }}
                onClick={() => addLabel(l)}
              >
                + {l}
              </button>
            ))}
          </div>
          <div className="input-group input-group-sm">
            <input
              type="text"
              className="form-control"
              placeholder="Custom label"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLabel(customLabel);
                }
              }}
            />
            <button
              className="btn btn-primary"
              onClick={() => addLabel(customLabel)}
              disabled={!customLabel.trim()}
            >
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

