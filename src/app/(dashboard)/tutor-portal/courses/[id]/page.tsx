"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getTutorCourse,
  addTutorSource,
  generateTutorCourse,
  publishTutorCourse,
  deleteTutorCourse,
  listUnits,
  listResources,
} from "@/features/lms/api";

function SourceList({ courseId, sources, isPolling }: { courseId: string; sources: { id: string; title: string; type: string; status: string; error?: string }[]; isPolling: boolean }) {
  const qc = useQueryClient();
  const [url, setUrl] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [manualText, setManualText] = useState("");

  const add = useMutation({
    mutationFn: () => addTutorSource(courseId, {
      url: url.trim(),
      manualTranscript: manualText.trim() || undefined,
    }),
    onSuccess: () => {
      setUrl("");
      setManualText("");
      setShowManual(false);
      qc.invalidateQueries({ queryKey: ["lms-tutor-course", courseId] });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="card mb-4">
      <div className="card-body">
        <h6 className="fw-semibold mb-3"><i className="fa-solid fa-cloud-arrow-up me-2"></i>Sources</h6>

        {sources.length > 0 ? (
          <ul className="list-group list-group-flush mb-3">
            {sources.map((s) => (
              <li key={s.id} className="list-group-item d-flex align-items-center justify-content-between px-0">
                <span className="d-flex align-items-center gap-2">
                  <i className={`bi ${
                    s.type === "youtube" ? "fa-brands fa-youtube" :
                    s.type === "pdf" ? "fa-solid fa-file-pdf" :
                    s.type === "docx" ? "fa-solid fa-file-word" :
                    "fa-solid fa-file-lines"
                  } text-muted`}></i>
                  <span style={{ fontSize: "0.875rem" }}>{s.title.length > 60 ? s.title.slice(0, 60) + "…" : s.title}</span>
                  <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.5625rem" }}>{s.type}</span>
                </span>
                <span className="d-flex align-items-center gap-2">
                  {s.status === "ready" && <span className="badge bg-success" style={{ fontSize: "0.625rem" }}>Ready</span>}
                  {s.status === "processing" && <span className="badge bg-warning" style={{ fontSize: "0.625rem" }}>Processing…</span>}
                  {s.status === "queued" && <span className="badge bg-secondary" style={{ fontSize: "0.625rem" }}>Queued</span>}
                  {s.status === "failed" && <span className="badge bg-danger" style={{ fontSize: "0.625rem" }}>Failed</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted mb-3" style={{ fontSize: "0.8125rem" }}>No sources added yet. Add YouTube videos, PDFs, or documents below.</p>
        )}

        {isPolling && (
          <div className="alert alert-info py-2 mb-3" style={{ fontSize: "0.8125rem" }}>
            <i className="fa-solid fa-hourglass-half me-1"></i> Sources are being processed. Content will appear when ready…
          </div>
        )}

        <form
          onSubmit={(e) => { e.preventDefault(); if (url.trim()) add.mutate(); }}
        >
          <div className="mb-2">
            <input
              className="form-control"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="YouTube URL, or paste a document link"
              required
            />
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={add.isPending || !url.trim()}>
              {add.isPending ? <span className="spinner-border spinner-border-sm" role="status"></span> : <i className="fa-solid fa-plus me-1"></i>}
              Add source
            </button>
            <button type="button" className="btn btn-outline-custom btn-sm" onClick={() => setShowManual(!showManual)}>
              <i className="fa-regular fa-clipboard me-1"></i> Paste transcript
            </button>
          </div>
        </form>

        {showManual && (
          <div className="mt-2">
            <textarea
              className="form-control"
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Paste a transcript or raw text content here…"
            />
          </div>
        )}
      </div>
    </div>
  );
}

function UnitResources({ unitId }: { unitId: string }) {
  const { data, isPending } = useQuery({
    queryKey: ["lms-unit-resources", unitId],
    queryFn: () => listResources(unitId),
  });
  const resources = data?.items ?? [];

  if (isPending) return <div className="py-2 text-muted" style={{ fontSize: "0.8125rem" }}><span className="spinner-border spinner-border-sm me-1" role="status"></span>Loading…</div>;
  if (resources.length === 0) return <div className="py-2 text-muted" style={{ fontSize: "0.8125rem" }}>No resources</div>;

  return (
    <ul className="list-group list-group-flush ms-3">
      {resources.map((r) => (
        <li key={r.id} className="list-group-item px-0 py-2" style={{ fontSize: "0.8125rem" }}>
          <span className="d-flex align-items-center gap-2">
            <i className={`bi ${
              r.type === "text" ? "fa-solid fa-file-lines" :
              r.type === "video" ? "fa-solid fa-circle-play" :
              r.type === "pdf" ? "fa-solid fa-file-pdf" :
              "fa-regular fa-file"
            } text-muted`}></i>
            <span className="fw-medium">{r.title}</span>
            <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.5rem" }}>{r.type}</span>
          </span>
          {r.type === "text" && r.content && (
            <div className="mt-1 ms-4 text-muted" style={{ fontSize: "0.75rem", whiteSpace: "pre-wrap", maxHeight: "4rem", overflow: "hidden" }}>
              {r.content.slice(0, 300)}{r.content.length > 300 ? "…" : ""}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function UnitPreview({ courseId }: { courseId: string }) {
  const { data: unitsData } = useQuery({
    queryKey: ["lms-subject-units", courseId],
    queryFn: () => listUnits(courseId),
  });
  const units = unitsData?.items ?? [];
  const [expandedUnit, setExpandedUnit] = useState<string | null>(null);

  if (units.length === 0) return null;

  return (
    <div className="card mb-4">
      <div className="card-body">
        <h6 className="fw-semibold mb-3"><i className="fa-solid fa-list-ul me-2"></i>Generated units ({units.length})</h6>
        <ul className="list-group list-group-flush">
          {units.map((u) => (
            <li key={u.id} className="list-group-item px-0" style={{ fontSize: "0.875rem" }}>
              <div
                className="d-flex align-items-center justify-content-between py-1"
                style={{ cursor: "pointer" }}
                onClick={() => setExpandedUnit(expandedUnit === u.id ? null : u.id)}
              >
                <span className="d-flex align-items-center gap-2">
                  <i className={`bi ${expandedUnit === u.id ? "fa-solid fa-chevron-down" : "fa-solid fa-chevron-right"} text-muted`} style={{ fontSize: "0.75rem" }}></i>
                  <span className="text-muted me-1">#{u.order + 1}</span>
                  {u.title}
                </span>
                <span className="text-muted">{u.resourceCount} resources</span>
              </div>
              {expandedUnit === u.id && <UnitResources unitId={u.id} />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function TutorCourseDetailPage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;
  const router = useRouter();
  const qc = useQueryClient();

  const { data, isPending, refetch } = useQuery({
    queryKey: ["lms-tutor-course", courseId],
    queryFn: () => getTutorCourse(courseId),
  });

  const course = data?.course;
  const sources = data?.sources ?? [];
  const isProcessing = sources.some((s) => s.status === "processing" || s.status === "queued");
  const allReady = sources.length > 0 && sources.every((s) => s.status === "ready");
  const hasUnits = (course?.unitCount ?? 0) > 0;

  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(() => refetch(), 3000);
    return () => clearInterval(interval);
  }, [isProcessing, refetch]);

  const generate = useMutation({
    mutationFn: () => generateTutorCourse(courseId),
    onSuccess: (res) => {
      toast.success(res.message);
      qc.invalidateQueries({ queryKey: ["lms-tutor-course", courseId] });
      qc.invalidateQueries({ queryKey: ["lms-subject-units", courseId] });
    },
    onError: (e) => toast.error(e.message),
  });

  const publish = useMutation({
    mutationFn: () => publishTutorCourse(courseId),
    onSuccess: () => {
      toast.success("Course published!");
      qc.invalidateQueries({ queryKey: ["lms-tutor-course", courseId] });
      qc.invalidateQueries({ queryKey: ["lms-tutor-courses"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: () => deleteTutorCourse(courseId),
    onSuccess: () => {
      toast.success("Course deleted");
      router.push("/tutor-portal");
    },
    onError: (e) => toast.error(e.message),
  });

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!course) return <div className="card"><div className="card-body">Course not found.</div></div>;

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/tutor-portal" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Portal</Link>
      </div>

      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-4">
        <div className="page-header mb-0">
          <h1 className="d-flex align-items-center gap-2">
            {course.title}
            <span className={`badge ${
              course.status === "published" ? "bg-success" :
              course.status === "ready" ? "bg-primary" :
              course.status === "processing" ? "bg-warning" :
              "bg-outline-secondary"
            } text-uppercase`} style={{ fontSize: "0.625rem" }}>{course.status}</span>
          </h1>
          <p className="text-muted mb-0">
            {course.sourceCount} sources · {course.unitCount} units · {course.totalWords.toLocaleString()} words
          </p>
        </div>
        <div className="d-flex gap-2">
          {allReady && !hasUnits && course.status === "draft" && (
            <button className="btn btn-primary" onClick={() => generate.mutate()} disabled={generate.isPending}>
              {generate.isPending ? <span className="spinner-border spinner-border-sm me-2" role="status"></span> : <i className="fa-solid fa-wand-magic-sparkles me-2"></i>}
              Generate content
            </button>
          )}
          {hasUnits && course.status === "ready" && (
            <button className="btn btn-success" onClick={() => publish.mutate()} disabled={publish.isPending}>
              <i className="fa-solid fa-globe me-2"></i> Publish
            </button>
          )}
          <button className="btn btn-outline-danger btn-sm" onClick={() => { if (confirm("Delete this course?")) remove.mutate(); }}>
            <i className="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>

      {course.description && (
        <div className="alert alert-light mb-4">{course.description}</div>
      )}

      <SourceList courseId={courseId} sources={sources} isPolling={isProcessing} />

      {allReady && !hasUnits && course.status === "draft" && (
        <div className="alert alert-primary mb-4">
          <i className="fa-solid fa-wand-magic-sparkles me-2"></i>
          All sources are ready. Click <strong>Generate content</strong> to create course units with AI-generated summaries and notes.
        </div>
      )}

      <UnitPreview courseId={courseId} />
    </div>
  );
}
