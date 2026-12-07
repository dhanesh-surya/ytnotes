"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AiText, InlineText } from "@/components/ai-text";
import type { NoteSectionDto } from "@/lib/dto";

export function NoteViewer({
  title,
  style,
  sourceId,
  sourceTitle,
  generatedAt,
  sections,
}: {
  title: string;
  style: string;
  sourceId: string;
  sourceTitle?: string;
  generatedAt: string;
  sections: NoteSectionDto[];
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sections
      .map((s, idx) => ({ section: s, index: idx }))
      .filter(({ section }) => {
        if (!q) return true;
        return (
          section.heading.toLowerCase().includes(q) ||
          section.content.toLowerCase().includes(q) ||
          section.keyPoints.some((k) => k.toLowerCase().includes(q))
        );
      });
  }, [sections, search]);

  const markdown = useMemo(() => {
    return [
      `# ${title}`,
      ...sections.map((s, i) => {
        const pts = s.keyPoints.length ? `\n\n${s.keyPoints.map((k) => `- ${k}`).join("\n")}` : "";
        return `## ${i + 1}. ${s.heading}\n\n${s.content}${pts}`;
      }),
    ].join("\n\n");
  }, [title, sections]);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(markdown);
      toast.success("Notes copied to clipboard");
    } catch {
      toast.error("Could not copy notes");
    }
  }

  function exportMd() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="content-section">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <Link href="/notes" className="btn btn-link btn-sm text-decoration-none p-0">
          <i className="fa-solid fa-arrow-left me-1"></i> Back
        </Link>
        <div className="d-flex flex-wrap gap-2">
          <Link href={`/sources/${sourceId}`} className="btn btn-sm btn-outline-custom">
            <i className="fa-solid fa-arrow-up-right-from-square me-1"></i> Open source
          </Link>
          <button type="button" className="btn btn-sm btn-outline-custom" onClick={copyAll}>
            <i className="fa-regular fa-copy me-1"></i> Copy
          </button>
          <button type="button" className="btn btn-sm btn-outline-custom" onClick={exportMd}>
            <i className="fa-solid fa-download me-1"></i> Export .md
          </button>
        </div>
      </div>

      <div className="mb-4">
        <h1 className="fw-semibold">{title}</h1>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">
          <div className="d-flex align-items-center gap-2 text-muted flex-wrap" style={{ fontSize: "0.875rem" }}>
            <i className="fa-regular fa-file"></i>
            <span>{sourceTitle ?? "Unknown source"}</span>
            <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>
              {style}
            </span>
            <span>{sections.length} sections</span>
            <span>{new Date(generatedAt).toLocaleDateString()}</span>
          </div>
          <input
            type="search"
            className="form-control form-control-sm"
            style={{ width: "14rem" }}
            placeholder="Filter sections…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="d-flex flex-column gap-3">
        {filtered.length === 0 ? (
          <div className="card">
            <div className="card-body">
              <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                No sections match &ldquo;{search}&rdquo;.
              </p>
            </div>
          </div>
        ) : (
          filtered.map(({ section, index }) => (
            <div className="card card-hover-minimal" key={index}>
              <div className="card-body">
                <h6 className="card-title fw-semibold d-flex align-items-center gap-2 mb-2">
                  <span
                    className="d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold flex-shrink-0"
                    style={{
                      width: "1.65rem",
                      height: "1.65rem",
                      fontSize: "0.75rem",
                      lineHeight: 1,
                      background: "rgb(var(--brand-rgb) / 0.1)",
                      color: "var(--brand-600)",
                    }}
                  >
                    {index + 1}
                  </span>
                  <InlineText text={section.heading} />
                </h6>
                <AiText
                  text={section.content}
                  className="text-muted mt-2 mb-3"
                  style={{ fontSize: "0.9rem", lineHeight: "1.65" }}
                />
                {section.keyPoints.length > 0 && (
                  <ul className="list-unstyled d-flex flex-column gap-1 mb-0 ps-1">
                    {section.keyPoints.map((point, j) => (
                      <li
                        key={j}
                        className="d-flex align-items-start gap-2"
                        style={{ fontSize: "0.875rem", lineHeight: "1.55" }}
                      >
                        <i
                          className="fa-solid fa-circle mt-2 flex-shrink-0"
                          style={{ color: "var(--brand-600)", fontSize: "0.4rem" }}
                        ></i>
                        <span>
                          <InlineText text={point} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
