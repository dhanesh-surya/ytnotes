"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { InlineText } from "@/components/ai-text";
import { updateDeck } from "@/features/flashcards/api";
import {
  FLASHCARD_COLORS,
  FLASHCARD_COLOR_MAP,
  type FlashcardColor,
} from "@/lib/flashcard-colors";

export interface ReviewerCard {
  front: string;
  back: string;
  tags: string[];
  color: FlashcardColor;
  memoryCue?: string;
}

export function DeckReviewer({
  deck,
}: {
  deck: { id: string; title: string; cards: ReviewerCard[] };
}) {
  const [cards, setCards] = useState<ReviewerCard[]>(deck.cards);
  const [colorFilter, setColorFilter] = useState<FlashcardColor | "all">("all");
  const [viewMode, setViewMode] = useState<"study" | "grid">("study");
  const [showLegend, setShowLegend] = useState(false);

  // Study queue stores original card indices from `cards`
  const filteredIndices = useMemo(() => {
    const out: number[] = [];
    cards.forEach((c, idx) => {
      if (colorFilter === "all" || c.color === colorFilter) out.push(idx);
    });
    return out;
  }, [cards, colorFilter]);

  const [queue, setQueue] = useState<number[]>(() => deck.cards.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [known, setKnown] = useState<Set<number>>(new Set());
  const [finished, setFinished] = useState(false);
  const [savingColor, setSavingColor] = useState(false);

  const resetStudy = useCallback((indices: number[]) => {
    setQueue(indices);
    setPos(0);
    setRevealed(false);
    setKnown(new Set());
    setFinished(false);
  }, []);

  const handleFilterChange = (next: FlashcardColor | "all") => {
    setColorFilter(next);
    const nextIndices = cards
      .map((c, idx) => (next === "all" || c.color === next ? idx : -1))
      .filter((idx) => idx !== -1);
    resetStudy(nextIndices);
  };

  const handleShuffle = () => {
    const copy = [...filteredIndices];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    resetStudy(copy);
    toast.success("Deck shuffled");
  };

  const activeCardIndex = queue[Math.min(pos, Math.max(0, queue.length - 1))] ?? 0;
  const card = cards[activeCardIndex];

  const mark = useCallback(
    (knewIt: boolean) => {
      if (queue.length === 0) return;
      const currentCardIdx = queue[pos];
      if (knewIt) {
        setKnown((s) => new Set(s).add(currentCardIdx));
        if (pos + 1 >= queue.length) {
          setFinished(true);
          return;
        }
        setPos((p) => p + 1);
        setRevealed(false);
      } else {
        setKnown((s) => {
          const next = new Set(s);
          next.delete(currentCardIdx);
          return next;
        });
        // Re-queue missed card at the end of the session if not already queued later
        const remainingLater = queue.slice(pos + 1);
        const shouldRequeue = !remainingLater.includes(currentCardIdx);
        const nextQueue = shouldRequeue ? [...queue, currentCardIdx] : queue;
        if (shouldRequeue) setQueue(nextQueue);
        if (pos + 1 >= nextQueue.length) {
          setFinished(true);
          return;
        }
        setPos((p) => p + 1);
        setRevealed(false);
      }
    },
    [pos, queue]
  );

  // Keyboard shortcuts in study mode
  useEffect(() => {
    if (viewMode !== "study" || finished || queue.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPos((p) => Math.max(0, p - 1));
        setRevealed(false);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPos((p) => Math.min(queue.length - 1, p + 1));
        setRevealed(false);
      } else if (revealed && e.key === "1") {
        e.preventDefault();
        mark(false);
      } else if (revealed && e.key === "2") {
        e.preventDefault();
        mark(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, finished, queue.length, revealed, mark]);

  const changeCardColor = async (cardIdx: number, color: FlashcardColor) => {
    if (savingColor || cards[cardIdx]?.color === color) return;
    const prevColor = cards[cardIdx].color;
    setCards((prev) => prev.map((c, i) => (i === cardIdx ? { ...c, color } : c)));
    setSavingColor(true);
    try {
      await updateDeck(deck.id, { cardIndex: cardIdx, color });
      toast.success(`Tagged as ${FLASHCARD_COLOR_MAP[color].label}`);
    } catch (err) {
      setCards((prev) => prev.map((c, i) => (i === cardIdx ? { ...c, color: prevColor } : c)));
      toast.error(err instanceof Error ? err.message : "Failed to update color");
    } finally {
      setSavingColor(false);
    }
  };

  const colorCounts = useMemo(() => {
    const counts = Object.fromEntries(FLASHCARD_COLORS.map((c) => [c, 0])) as Record<
      FlashcardColor,
      number
    >;
    cards.forEach((c) => {
      counts[c.color] += 1;
    });
    return counts;
  }, [cards]);

  const knownInFilter = filteredIndices.filter((i) => known.has(i)).length;
  const progressPct =
    filteredIndices.length > 0 ? Math.round((knownInFilter / filteredIndices.length) * 100) : 0;

  return (
    <div>
      {/* Color Filter & Controls Bar */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-1">
          <button
            type="button"
            className={`btn btn-sm ${colorFilter === "all" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => handleFilterChange("all")}
          >
            All ({cards.length})
          </button>
          {FLASHCARD_COLORS.map((c) => {
            const count = colorCounts[c];
            if (count === 0) return null;
            const meta = FLASHCARD_COLOR_MAP[c];
            const active = colorFilter === c;
            return (
              <button
                key={c}
                type="button"
                className="btn btn-sm d-inline-flex align-items-center gap-1"
                style={{
                  background: active ? meta.hex : meta.bgSoft,
                  color: active ? "#fff" : "inherit",
                  border: `1px solid ${active ? meta.hex : meta.borderSoft}`,
                }}
                onClick={() => handleFilterChange(c)}
                title={meta.meaning}
              >
                <span
                  className="rounded-circle"
                  style={{
                    width: "0.55rem",
                    height: "0.55rem",
                    background: active ? "#fff" : meta.hex,
                  }}
                />
                <span>{meta.label}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => setShowLegend((v) => !v)}
            title="Color memory guide"
          >
            <i className="fa-solid fa-palette me-1"></i>
            Guide
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={handleShuffle}
            disabled={filteredIndices.length < 2}
            title="Shuffle cards"
          >
            <i className="fa-solid fa-shuffle me-1"></i>
            Shuffle
          </button>
          <div className="btn-group btn-group-sm" role="group" aria-label="View mode">
            <button
              type="button"
              className={`btn ${viewMode === "study" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setViewMode("study")}
            >
              Study
            </button>
            <button
              type="button"
              className={`btn ${viewMode === "grid" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setViewMode("grid")}
            >
              All Cards
            </button>
          </div>
        </div>
      </div>

      {showLegend && (
        <div className="card mb-3">
          <div className="card-body py-2">
            <div className="row g-2">
              {FLASHCARD_COLORS.map((c) => {
                const meta = FLASHCARD_COLOR_MAP[c];
                return (
                  <div className="col-6 col-md-4" key={c}>
                    <div className="d-flex align-items-start gap-2 py-1">
                      <span
                        className="rounded-circle flex-shrink-0 mt-1"
                        style={{ width: "0.65rem", height: "0.65rem", background: meta.hex }}
                      />
                      <div>
                        <div className="fw-semibold" style={{ fontSize: "0.75rem" }}>
                          {meta.label}
                        </div>
                        <div className="text-muted" style={{ fontSize: "0.6875rem" }}>
                          {meta.meaning}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {viewMode === "grid" ? (
        <div className="row g-3">
          {filteredIndices.map((idx) => {
            const c = cards[idx];
            const meta = FLASHCARD_COLOR_MAP[c.color];
            return (
              <div className="col-12 col-md-6" key={idx}>
                <div
                  className="card h-100 overflow-hidden"
                  style={{ borderColor: meta.borderSoft }}
                >
                  <div style={{ height: "4px", background: meta.hex }} />
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                      <span
                        className="badge d-inline-flex align-items-center gap-1"
                        style={{
                          background: meta.bgSoft,
                          color: meta.hex,
                          border: `1px solid ${meta.borderSoft}`,
                          fontSize: "0.6875rem",
                        }}
                      >
                        <i className={meta.icon}></i>
                        {meta.label}
                      </span>
                      <div className="d-flex align-items-center gap-1">
                        {FLASHCARD_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            className="btn p-0 rounded-circle border-0"
                            onClick={() => changeCardColor(idx, col)}
                            title={`Set color: ${FLASHCARD_COLOR_MAP[col].label}`}
                            style={{
                              width: "0.75rem",
                              height: "0.75rem",
                              background: FLASHCARD_COLOR_MAP[col].hex,
                              opacity: c.color === col ? 1 : 0.3,
                              outline: c.color === col ? `2px solid ${FLASHCARD_COLOR_MAP[col].hex}` : "none",
                              outlineOffset: "1px",
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="fw-medium mb-2" style={{ fontSize: "0.95rem" }}>
                      <InlineText text={c.front} />
                    </p>
                    <p className="text-muted border-top pt-2 mb-2" style={{ fontSize: "0.85rem" }}>
                      <InlineText text={c.back} />
                    </p>
                    {c.memoryCue && (
                      <div
                        className="rounded-2 px-2 py-1 mt-auto"
                        style={{ background: meta.bgSoft, fontSize: "0.75rem" }}
                      >
                        <i className="fa-solid fa-lightbulb me-1" style={{ color: meta.hex }}></i>
                        {c.memoryCue}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : finished ? (
        <div className="card">
          <div className="card-body d-flex flex-column align-items-center gap-3 py-5 text-center">
            <i className="fa-regular fa-face-laugh text-primary" style={{ fontSize: "2.25rem" }}></i>
            <div>
              <p className="fw-semibold mb-1" style={{ fontSize: "1.125rem" }}>
                Session complete — {knownInFilter} of {filteredIndices.length} mastered
              </p>
              <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                Use the color filters above to focus on specific card types, or review again.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => resetStudy(filteredIndices)}
            >
              <i className="fa-solid fa-rotate me-2"></i> Review again
            </button>
          </div>
        </div>
      ) : !card ? (
        <div className="card">
          <div className="card-body text-center text-muted py-5">
            No cards in this color filter.
          </div>
        </div>
      ) : (
        (() => {
          const meta = FLASHCARD_COLOR_MAP[card.color];
          return (
            <div>
              {/* Progress */}
              <div className="mb-3">
                <div
                  className="d-flex align-items-center justify-content-between text-muted mb-1"
                  style={{ fontSize: "0.8125rem" }}
                >
                  <span>
                    Card {pos + 1} / {queue.length}
                  </span>
                  <span>
                    {knownInFilter} / {filteredIndices.length} known ({progressPct}%)
                  </span>
                </div>
                <div className="progress" style={{ height: "6px" }}>
                  <div
                    className="progress-bar"
                    style={{ width: `${progressPct}%`, background: meta.hex }}
                  />
                </div>
              </div>

              {/* Flashcard */}
              <div
                className="card mb-4 overflow-hidden"
                style={{
                  minHeight: "17rem",
                  cursor: "pointer",
                  borderColor: meta.borderSoft,
                  background: `linear-gradient(180deg, ${meta.bgSoft} 0%, transparent 45%)`,
                }}
                onClick={() => setRevealed((r) => !r)}
              >
                <div style={{ height: "5px", background: meta.hex }} />
                <div className="card-body d-flex flex-column p-4" style={{ minHeight: "16.5rem" }}>
                  {/* Card header: Color badge + Color switcher */}
                  <div
                    className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      className="badge d-inline-flex align-items-center gap-1"
                      style={{
                        background: meta.bgSoft,
                        color: meta.hex,
                        border: `1px solid ${meta.borderSoft}`,
                        fontSize: "0.75rem",
                      }}
                    >
                      <i className={meta.icon}></i>
                      {meta.label}
                    </span>

                    <div className="d-flex align-items-center gap-1" title="Change memory color">
                      {FLASHCARD_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          className="btn p-0 rounded-circle border-0"
                          disabled={savingColor}
                          onClick={() => changeCardColor(activeCardIndex, col)}
                          title={`Tag as ${FLASHCARD_COLOR_MAP[col].label}`}
                          style={{
                            width: "0.9rem",
                            height: "0.9rem",
                            background: FLASHCARD_COLOR_MAP[col].hex,
                            opacity: card.color === col ? 1 : 0.3,
                            outline:
                              card.color === col
                                ? `2px solid ${FLASHCARD_COLOR_MAP[col].hex}`
                                : "none",
                            outlineOffset: "2px",
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Card center content */}
                  <div className="my-auto text-center py-2">
                    <p className="fw-semibold mb-3" style={{ fontSize: "1.2rem", lineHeight: "1.55" }}>
                      <InlineText text={card.front} />
                    </p>

                    {revealed ? (
                      <div className="border-top pt-3 mt-2">
                        <p className="mb-2" style={{ fontSize: "0.975rem", lineHeight: "1.6" }}>
                          <InlineText text={card.back} />
                        </p>
                        {card.memoryCue && (
                          <div
                            className="d-inline-block rounded-3 px-3 py-2 mt-2 text-start"
                            style={{
                              background: meta.bgSoft,
                              border: `1px solid ${meta.borderSoft}`,
                              fontSize: "0.8125rem",
                            }}
                          >
                            <i
                              className="fa-solid fa-lightbulb me-1"
                              style={{ color: meta.hex }}
                            ></i>
                            <span className="fw-semibold">Memory cue:</span> {card.memoryCue}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p
                        className="text-muted mb-0 d-inline-flex align-items-center gap-1"
                        style={{ fontSize: "0.8125rem" }}
                      >
                        <i className="fa-solid fa-eye"></i> Click or press Space to reveal
                      </p>
                    )}
                  </div>

                  {/* Tags */}
                  {card.tags.length > 0 && (
                    <div className="d-flex flex-wrap justify-content-center gap-1 mt-3">
                      {card.tags.map((t) => (
                        <span
                          key={t}
                          className="badge border text-body-secondary bg-body-tertiary"
                          style={{ fontSize: "0.6875rem", fontWeight: 500 }}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              {revealed ? (
                <div className="d-flex justify-content-center gap-3">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => mark(false)}
                  >
                    <i className="fa-solid fa-rotate-left me-1"></i>
                    Still learning <kbd className="ms-1 opacity-75">1</kbd>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => mark(true)}
                  >
                    <i className="fa-solid fa-check me-1"></i>
                    I knew it <kbd className="ms-1 opacity-75">2</kbd>
                  </button>
                </div>
              ) : (
                <div className="d-flex justify-content-center align-items-center gap-3">
                  <button
                    type="button"
                    className="btn btn-link text-decoration-none"
                    disabled={pos === 0}
                    onClick={() => {
                      setPos((p) => Math.max(0, p - 1));
                      setRevealed(false);
                    }}
                  >
                    <i className="fa-solid fa-chevron-left me-1"></i> Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => setRevealed(true)}
                  >
                    <i className="fa-solid fa-eye me-1"></i> Show answer
                  </button>
                  <button
                    type="button"
                    className="btn btn-link text-decoration-none"
                    disabled={pos + 1 >= queue.length}
                    onClick={() => {
                      setPos((p) => Math.min(queue.length - 1, p + 1));
                      setRevealed(false);
                    }}
                  >
                    Next <i className="fa-solid fa-chevron-right ms-1"></i>
                  </button>
                </div>
              )}
            </div>
          );
        })()
      )}
    </div>
  );
}
