"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createSource, uploadSource } from "@/features/sources/api";

const MAX_MB = 15;
type Tab = "video" | "file";
type ImportMode = "source" | "short-notes";

export function SourceImportForm({ initialTab = "video" }: { initialTab?: Tab }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [mode, setMode] = useState<ImportMode>("source");
  const [shortNoteLang, setShortNoteLang] = useState<"en" | "hi">("en");

  const [url, setUrl] = useState("");
  const [urlBusy, setUrlBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function submitUrl(e: React.FormEvent) {
    e.preventDefault();
    setUrlBusy(true);
    try {
      const res = await createSource(url.trim());
      if (!res.sourceId) {
        toast.error(res.message || "Import failed unexpectedly");
        return;
      } else if (!res.duplicate) {
        toast.success(
          mode === "short-notes"
            ? "Import queued — Short Notes will generate automatically"
            : "Import queued — transcript is being fetched"
        );
      }
      router.push(
        mode === "short-notes"
          ? `/short-notes?pendingSourceId=${res.sourceId}&lang=${shortNoteLang}`
          : `/sources/${res.sourceId}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setUrlBusy(false);
    }
  }

  async function submitFile(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setFileBusy(true);
    try {
      const res = await uploadSource(file);
      if (!res.sourceId) {
        toast.error(res.message || "Upload failed unexpectedly");
        return;
      }
      if (!res.duplicate) {
        toast.success(
          mode === "short-notes"
            ? "Upload accepted — Short Notes will generate automatically"
            : "Upload accepted — text is being extracted"
        );
      }
      router.push(
        mode === "short-notes"
          ? `/short-notes?pendingSourceId=${res.sourceId}&lang=${shortNoteLang}`
          : `/sources/${res.sourceId}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setFileBusy(false);
    }
  }

  function onPick(f: File | null) {
    setFile(f);
    if (f && f.size > MAX_MB * 1024 * 1024) {
      toast.error(`Files up to ${MAX_MB} MB are supported`);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="mx-auto" style={{ maxWidth: "40rem" }}>
      <div className="page-header mb-4">
        <h1>Add a learning source</h1>
        <p className="text-muted mb-0">
          YouTube videos use captions or audio transcription. PDF, DOCX and TXT files are parsed locally with
          page-aligned chunks.
        </p>
      </div>

      <div className="d-flex gap-2 mb-4" role="tablist" aria-label="Source type">
        <button
          role="tab"
          aria-selected={tab === "video"}
          onClick={() => {
            setFile(null);
            setTab("video");
          }}
          className={`btn rounded-pill ${tab === "video" ? "btn-primary" : "btn-outline-custom"}`}
        >
          <i className="fa-brands fa-youtube me-2"></i> YouTube
        </button>
        <button
          role="tab"
          aria-selected={tab === "file"}
          onClick={() => setTab("file")}
          className={`btn rounded-pill ${tab === "file" ? "btn-primary" : "btn-outline-custom"}`}
        >
          <i className="fa-regular fa-file me-2"></i> Document
        </button>
      </div>

      {/* Output Mode: Standard Source vs Short Notes */}
      <div className="card mb-4">
        <div className="card-body py-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            <span className="fw-semibold" style={{ fontSize: "0.875rem" }}>
              After import
            </span>
            {mode === "short-notes" && (
              <div className="d-flex align-items-center gap-1">
                <small className="text-muted me-1">Language:</small>
                <button
                  type="button"
                  onClick={() => setShortNoteLang("en")}
                  className={`btn btn-sm rounded-pill ${shortNoteLang === "en" ? "btn-primary" : "btn-outline-custom"}`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setShortNoteLang("hi")}
                  className={`btn btn-sm rounded-pill ${shortNoteLang === "hi" ? "btn-primary" : "btn-outline-custom"}`}
                >
                  हिन्दी
                </button>
              </div>
            )}
          </div>
          <div className="row g-2">
            <div className="col-12 col-sm-6">
              <button
                type="button"
                onClick={() => setMode("source")}
                className={`btn text-start p-3 w-100 border rounded-3 ${
                  mode === "source" ? "border-primary bg-primary bg-opacity-10" : ""
                }`}
              >
                <div className="fw-semibold d-flex align-items-center gap-2" style={{ fontSize: "0.875rem" }}>
                  <i className="fa-solid fa-layer-group text-primary"></i> Standard Workspace
                </div>
                <small className="text-muted d-block mt-1">
                  Open full source workspace (summaries, notes, courses, quizzes, Q&amp;A).
                </small>
              </button>
            </div>
            <div className="col-12 col-sm-6">
              <button
                type="button"
                onClick={() => setMode("short-notes")}
                className={`btn text-start p-3 w-100 border rounded-3 ${
                  mode === "short-notes" ? "border-primary bg-primary bg-opacity-10" : ""
                }`}
              >
                <div className="fw-semibold d-flex align-items-center gap-2" style={{ fontSize: "0.875rem" }}>
                  <i className="fa-solid fa-bolt text-primary"></i> Short Notes
                  <span className="badge bg-primary bg-opacity-10 text-primary ms-auto" style={{ fontSize: "0.65rem" }}>
                    New
                  </span>
                </div>
                <small className="text-muted d-block mt-1">
                  All main topics, subtopics, key points &amp; MCQs — extendable to 100+ topics.
                </small>
              </button>
            </div>
          </div>
        </div>
      </div>

      {tab === "video" ? (
        <div key="video" className="card mb-4">
          <div className="card-body">
            <h5 className="card-title fw-semibold d-flex align-items-center gap-2">
              <i className="fa-brands fa-youtube text-danger"></i> YouTube video
            </h5>
            <p className="card-text text-muted">
              Supports watch, youtu.be, Shorts and live URLs. Videos are read via captions — if a
              video has none, you can paste its transcript after importing.
            </p>
            <form onSubmit={submitUrl} className="d-flex flex-column flex-sm-row gap-3 align-items-sm-end">
              <div className="flex-grow-1">
                <label htmlFor="url" className="form-label">Video URL</label>
                <input
                  id="url"
                  type="url"
                  className="form-control"
                  autoFocus
                  required
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ minWidth: "10rem" }}
                disabled={urlBusy || !url.trim()}
              >
                {urlBusy ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Importing…
                  </>
                ) : (
                  "Import video"
                )}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div key="file" className="card mb-4">
          <div className="card-body">
            <h5 className="card-title fw-semibold d-flex align-items-center gap-2">
              <i className="fa-regular fa-file"></i> Document
            </h5>
            <p className="card-text text-muted">
              .pdf (needs a text layer), .docx or .txt — up to {MAX_MB} MB. Scanned/image-only PDFs
              will be supported when OCR lands.
            </p>
            <form onSubmit={submitFile} className="d-flex flex-column flex-sm-row gap-3 align-items-sm-end">
              <div className="flex-grow-1">
                <label htmlFor="file" className="form-label">File</label>
                <input
                  id="file"
                  ref={fileInput}
                  type="file"
                  className="form-control"
                  accept=".pdf,.docx,.txt,text/plain"
                  required
                  onChange={(e) => onPick(e.target.files?.[0] ?? null)}
                />
                {file && (
                  <small className="text-muted">
                    {file.name} · {(file.size / 1e6).toFixed(2)} MB
                  </small>
                )}
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ minWidth: "10rem" }}
                disabled={fileBusy || !file}
              >
                {fileBusy ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Uploading…
                  </>
                ) : (
                  "Upload file"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
