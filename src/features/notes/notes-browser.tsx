"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { deleteNote } from "@/features/notes/api";
import type { NoteStyle } from "@/lib/dto";

export interface NoteListItem {
  id: string;
  sourceId: string;
  title: string;
  style: NoteStyle | string;
  sectionCount: number;
  keyPointCount: number;
  previewText: string;
  createdAt: string;
  sourceTitle?: string;
  sourceType?: string;
}

type SortKey = "newest" | "sections" | "alpha";

function styleBadgeClass(style: string): string {
  if (style === "outline") return "bg-info bg-opacity-10 text-info";
  if (style === "flashcard-friendly") return "bg-warning bg-opacity-10 text-warning";
  return "bg-primary bg-opacity-10 text-primary";
}

function sourceIcon(type?: string): string {
  if (type === "youtube") return "fa-brands fa-youtube";
  if (type === "pdf") return "fa-regular fa-file-pdf";
  if (type === "docx") return "fa-regular fa-file-word";
  return "fa-regular fa-file-lines";
}

export function NotesBrowser({ initialNotes }: { initialNotes: NoteListItem[] }) {
  const [notes, setNotes] = useState<NoteListItem[]>(initialNotes);
  const [search, setSearch] = useState("");
  const [styleFilter, setStyleFilter] = useState<"all" | NoteStyle>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalSections = notes.reduce((s, n) => s + n.sectionCount, 0);
    const totalPoints = notes.reduce((s, n) => s + n.keyPointCount, 0);
    return { totalSections, totalPoints };
  }, [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (styleFilter !== "all" && n.style !== styleFilter) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.previewText.toLowerCase().includes(q) &&
        !(n.sourceTitle ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "sections") return b.sectionCount - a.sectionCount;
      if (sort === "alpha") return a.title.localeCompare(b.title);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [notes, search, styleFilter, sort]);

  async function handleDelete(note: NoteListItem) {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    setDeletingId(note.id);
    try {
      await deleteNote(note.id);
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      toast.success("Note deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete note");
    } finally {
      setDeletingId(null);
    }
  }

  if (notes.length === 0) {
    return (
      <div className="card">
        <div className="card-body">
          <h5 className="card-title fw-semibold">No notes yet</h5>
          <p className="card-text text-muted mb-0">
            Pick a processed source above and generate structured study notes in one click.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Stats Strip */}
      <div className="row g-2 mb-3">
        <div className="col-4">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Notes</small>
            <span className="fw-semibold fs-5">{notes.length}</span>
          </div>
        </div>
        <div className="col-4">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Total sections</small>
            <span className="fw-semibold fs-5">{stats.totalSections}</span>
          </div>
        </div>
        <div className="col-4">
          <div className="border rounded-3 p-3 bg-body">
            <small className="text-muted d-block">Key points</small>
            <span className="fw-semibold fs-5">{stats.totalPoints}</span>
          </div>
        </div>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="card mb-3">
        <div className="card-body py-2 px-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex flex-wrap align-items-center gap-1">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "structured", label: "Structured" },
                  { key: "outline", label: "Outline" },
                  { key: "flashcard-friendly", label: "Flashcard-friendly" },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStyleFilter(s.key)}
                  className={`btn btn-sm rounded-pill ${
                    styleFilter === s.key ? "btn-primary" : "btn-outline-custom"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ width: "14rem" }}
                placeholder="Search notes or sources…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="form-select form-select-sm"
                style={{ width: "10.5rem" }}
                aria-label="Sort notes"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="newest">Newest first</option>
                <option value="sections">Most sections</option>
                <option value="alpha">A → Z</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Notes Grid */}
      {filtered.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
              No notes match your current filters.
            </p>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {filtered.map((note) => (
            <div className="col-12 col-sm-6 col-lg-4" key={note.id}>
              <div className="card card-hover-minimal h-100 d-flex flex-column">
                <div className="card-body d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                      <span
                        className={`badge text-uppercase ${styleBadgeClass(note.style)}`}
                        style={{ fontSize: "0.625rem" }}
                      >
                        {note.style}
                      </span>
                      <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                        {new Date(note.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <Link href={`/notes/${note.id}`} className="text-decoration-none text-reset">
                      <h6 className="card-title fw-semibold text-truncate-2 mb-1">{note.title}</h6>
                    </Link>
                    {note.previewText && (
                      <p className="card-text text-muted text-truncate-2 mb-0" style={{ fontSize: "0.85rem" }}>
                        {note.previewText}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="text-muted mb-2" style={{ fontSize: "0.75rem" }}>
                      {note.sectionCount} sections · {note.keyPointCount} key points
                    </div>
                    <div className="d-flex align-items-center justify-content-between gap-2 pt-2 border-top">
                      <Link
                        href={`/sources/${note.sourceId}`}
                        className="text-muted text-decoration-none text-truncate"
                        style={{ fontSize: "0.75rem", maxWidth: "55%" }}
                        title={note.sourceTitle ?? "View source"}
                      >
                        <i className={`${sourceIcon(note.sourceType)} me-1`}></i>
                        {note.sourceTitle ?? "Source"}
                      </Link>
                      <div className="d-flex align-items-center gap-1">
                        <Link href={`/notes/${note.id}`} className="btn btn-sm btn-outline-custom">
                          Open
                        </Link>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          title="Delete note"
                          disabled={deletingId === note.id}
                          onClick={() => handleDelete(note)}
                        >
                          {deletingId === note.id ? (
                            <span className="spinner-border spinner-border-sm" role="status"></span>
                          ) : (
                            <i className="fa-solid fa-trash"></i>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
