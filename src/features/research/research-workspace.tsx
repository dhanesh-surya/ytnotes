"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getResearchProject, askResearch } from "@/features/research/api";
import { AiText, InlineText } from "@/components/ai-text";
import type { CitationDto } from "@/lib/dto";

function CitationChip({ c }: { c: CitationDto }) {
  return (
    <span
      title={c.quote ? `“${c.quote}”` : c.ref}
      className="badge bg-outline-secondary"
      style={{ fontSize: "0.6875rem", fontWeight: "normal" }}
    >
      <i className="fa-solid fa-link me-1"></i>
      {c.ref}
    </span>
  );
}

export function ResearchWorkspace({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [question, setQuestion] = useState("");

  const projectQuery = useQuery({
    queryKey: ["research-project", projectId],
    queryFn: () => getResearchProject(projectId).then((r) => r.project),
  });

  const askMutation = useMutation({
    mutationFn: (q: string) => askResearch(projectId, q),
    onSuccess: ({ project }) => {
      setQuestion("");
      qc.setQueryData(["research-project", projectId], project);
      qc.invalidateQueries({ queryKey: ["research-projects"] });
    },
    onError: (err) => toast.error(err.message),
  });

  if (projectQuery.isPending) {
    return (
      <div className="placeholder-glow">
        <div className="placeholder col-6 mb-3" style={{ height: "2rem" }}></div>
        <div className="placeholder col-12" style={{ height: "12rem" }}></div>
      </div>
    );
  }

  const project = projectQuery.data;
  if (!project) {
    return (
      <div className="card">
        <div className="card-body">
          <h5 className="card-title fw-semibold">Project not found</h5>
          <Link href="/research" className="btn btn-link p-0">Back to research</Link>
        </div>
      </div>
    );
  }

  const findings = project.findings ?? [];

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/research" className="btn btn-link btn-sm text-decoration-none p-0">
          <i className="fa-solid fa-arrow-left me-1"></i> Back
        </Link>
      </div>

      <div className="page-header mb-4">
        <h1 className="fw-semibold">{project.title}</h1>
        <p className="text-muted mb-0">
          <i className="fa-solid fa-layer-group me-1"></i>
          {project.sourceIds.length} source{project.sourceIds.length === 1 ? "" : "s"} ·{" "}
          {findings.length} finding{findings.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <h6 className="card-title fw-semibold d-flex align-items-center gap-2">
            <i className="fa-regular fa-circle-question"></i> Ask across your sources
          </h6>
          <form
            className="d-flex gap-2 mt-2"
            onSubmit={(e) => {
              e.preventDefault();
              const q = question.trim();
              if (!q || askMutation.isPending) return;
              askMutation.mutate(q);
            }}
          >
            <input
              type="text"
              className="form-control"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. How do these sources differ on X?"
            />
            <button type="submit" className="btn btn-primary" disabled={askMutation.isPending || !question.trim()}>
              {askMutation.isPending ? (
                <span className="spinner-border spinner-border-sm me-1" role="status"></span>
              ) : (
                <i className="fa-solid fa-magnifying-glass me-1"></i>
              )}
              Research
            </button>
          </form>
        </div>
      </div>

      {askMutation.isPending && (
        <div className="card mb-3">
          <div className="card-body d-flex align-items-center gap-2 text-muted">
            <span className="spinner-border spinner-border-sm" role="status"></span>
            Synthesizing an answer with citations…
          </div>
        </div>
      )}

      {findings.length === 0 && !askMutation.isPending ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <i className="fa-solid fa-brain text-muted" style={{ fontSize: "3rem" }}></i>
            <h5 className="fw-semibold mt-3">No findings yet</h5>
            <p className="text-muted mb-0">Ask a question above to synthesize across your sources.</p>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {findings.map((f, i) => (
            <div className="card" key={i}>
              <div className="card-body">
                <p className="fw-semibold mb-2">
                  <i className="fa-regular fa-circle-question me-1 text-muted"></i>
                  <InlineText text={f.question} />
                </p>
                <AiText text={f.answer} className="mb-2" style={{ fontSize: "0.9375rem", lineHeight: "1.6" }} />
                {f.citations.length > 0 && (
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    {f.citations.map((c, j) => (
                      <CitationChip key={j} c={c} />
                    ))}
                  </div>
                )}
                <small className="text-muted d-block mt-2" style={{ fontSize: "0.6875rem" }}>
                  {new Date(f.createdAt).toLocaleString()}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
