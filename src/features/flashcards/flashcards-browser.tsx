"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { deleteDeck } from "@/features/flashcards/api";
import {
  FLASHCARD_COLORS,
  FLASHCARD_COLOR_MAP,
  type FlashcardColor,
} from "@/lib/flashcard-colors";

export interface DeckSummaryItem {
  id: string;
  title: string;
  style: string;
  cardCount: number;
  colorCounts: Record<FlashcardColor, number>;
  createdAt: string;
}

export function FlashcardsBrowser({ initialDecks }: { initialDecks: DeckSummaryItem[] }) {
  const [decks, setDecks] = useState<DeckSummaryItem[]>(initialDecks);
  const [search, setSearch] = useState("");
  const [styleFilter, setStyleFilter] = useState<"all" | "basic" | "detailed" | "cloze">("all");
  const [legendOpen, setLegendOpen] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return decks.filter((d) => {
      if (styleFilter !== "all" && d.style !== styleFilter) return false;
      if (q && !d.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [decks, search, styleFilter]);

  async function handleDelete(e: React.MouseEvent, id: string, title: string) {
    e.preventDefault();
    e.stopPropagation();
    if (deletingId) return;
    setDeletingId(id);
    try {
      await deleteDeck(id);
      setDecks((prev) => prev.filter((d) => d.id !== id));
      toast.success(`Deleted "${title}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete deck");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      {/* Color Concept Memory Guide */}
      <div className="card mb-4">
        <div className="card-body py-3">
          <div className="d-flex align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              <i className="fa-solid fa-palette text-primary"></i>
              <span className="fw-semibold" style={{ fontSize: "0.9375rem" }}>
                Color-Coded Memory System
              </span>
              <span className="text-muted d-none d-sm-inline" style={{ fontSize: "0.8rem" }}>
                — visual anchors help your brain recall facts faster
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link text-decoration-none p-0"
              onClick={() => setLegendOpen((v) => !v)}
            >
              {legendOpen ? "Hide guide" : "Show guide"}
            </button>
          </div>

          {legendOpen && (
            <div className="row g-2 mt-2">
              {FLASHCARD_COLORS.map((c) => {
                const meta = FLASHCARD_COLOR_MAP[c];
                return (
                  <div className="col-12 col-sm-6 col-lg-4" key={c}>
                    <div
                      className="rounded-3 p-2 h-100 d-flex align-items-start gap-2"
                      style={{
                        background: meta.bgSoft,
                        border: `1px solid ${meta.borderSoft}`,
                      }}
                    >
                      <span
                        className="rounded-circle flex-shrink-0 mt-1"
                        style={{ width: "0.75rem", height: "0.75rem", background: meta.hex }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="fw-semibold" style={{ fontSize: "0.8rem" }}>
                          <i className={`${meta.icon} me-1`} style={{ color: meta.hex }}></i>
                          {meta.label}
                        </div>
                        <div className="text-muted" style={{ fontSize: "0.72rem", lineHeight: 1.35 }}>
                          {meta.meaning}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      {decks.length > 0 && (
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex flex-wrap gap-1">
            {(["all", "basic", "detailed", "cloze"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`btn btn-sm ${styleFilter === st ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => setStyleFilter(st)}
              >
                {st === "all" ? "All styles" : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="form-control form-control-sm"
            style={{ maxWidth: "16rem" }}
            placeholder="Search decks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {/* Decks grid */}
      {decks.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <h5 className="card-title fw-semibold">No decks yet</h5>
            <p className="card-text text-muted mb-0">
              Pick a processed source above and generate a color-coded flashcard deck in one click.
            </p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <div className="card-body text-muted">No decks match your filter.</div>
        </div>
      ) : (
        <div className="row g-3">
          {filtered.map((deck) => (
            <div className="col-12 col-sm-6 col-lg-4" key={deck.id}>
              <Link href={`/flashcards/${deck.id}`} className="text-decoration-none">
                <div className="card h-100 overflow-hidden" style={{ transition: "opacity 0.15s" }}>
                  {/* Color distribution bar */}
                  <div className="d-flex" style={{ height: "4px" }}>
                    {FLASHCARD_COLORS.map((c) => {
                      const count = deck.colorCounts[c] ?? 0;
                      if (count === 0 || deck.cardCount === 0) return null;
                      return (
                        <div
                          key={c}
                          title={`${FLASHCARD_COLOR_MAP[c].label}: ${count}`}
                          style={{
                            width: `${(count / deck.cardCount) * 100}%`,
                            background: FLASHCARD_COLOR_MAP[c].hex,
                          }}
                        />
                      );
                    })}
                  </div>

                  <div className="card-body d-flex flex-column">
                    <div className="d-flex align-items-start justify-content-between gap-2 mb-1">
                      <h6 className="card-title fw-semibold text-truncate-2 mb-0">{deck.title}</h6>
                      <button
                        type="button"
                        className="btn btn-sm border-0 p-1 text-muted flex-shrink-0"
                        onClick={(e) => handleDelete(e, deck.id, deck.title)}
                        disabled={deletingId === deck.id}
                        title="Delete deck"
                      >
                        <i className="fa-solid fa-trash" style={{ fontSize: "0.75rem" }}></i>
                      </button>
                    </div>

                    <p className="card-text text-muted mb-3" style={{ fontSize: "0.875rem" }}>
                      <i className="fa-solid fa-layer-group me-1"></i>
                      {deck.cardCount} card{deck.cardCount === 1 ? "" : "s"}
                    </p>

                    <div className="d-flex align-items-center justify-content-between mt-auto">
                      <span
                        className="badge border text-body-secondary bg-body-tertiary text-uppercase"
                        style={{ fontSize: "0.625rem" }}
                      >
                        {deck.style}
                      </span>
                      <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                        {new Date(deck.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
