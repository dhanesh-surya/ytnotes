"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { listSources } from "@/features/sources/api";
import { createResearchProject } from "@/features/research/api";

export function NewResearchForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const sourcesQuery = useQuery({
    queryKey: ["sources-for-generation"],
    queryFn: () => listSources(50),
  });

  const ready = useMemo(
    () => (sourcesQuery.data?.items ?? []).filter((s) => s.status === "ready"),
    [sourcesQuery.data]
  );

  const mutation = useMutation({
    mutationFn: () => createResearchProject(title.trim() || "Untitled research", [...selected]),
    onSuccess: ({ project }) => {
      toast.success("Research project created");
      router.push(`/research/${project.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="card mb-4">
      <div className="card-body">
        <h5 className="card-title fw-semibold d-flex align-items-center gap-2">
          <i className="fa-solid fa-brain"></i> New research workspace
        </h5>
        <p className="card-text text-muted">
          Select multiple processed sources, then ask questions that synthesize across all of them
          with citations.
        </p>

        <div className="mb-3">
          <label htmlFor="research-title" className="form-label">Project title</label>
          <input
            id="research-title"
            type="text"
            className="form-control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Comparative analysis of my ML sources"
          />
        </div>

        {sourcesQuery.isPending && (
          <div className="placeholder-glow">
            <div className="placeholder col-12" style={{ height: "5rem" }}></div>
          </div>
        )}

        {sourcesQuery.data && ready.length === 0 && (
          <div className="border border-dashed rounded-3 p-4">
            <p className="text-muted mb-2" style={{ fontSize: "0.875rem" }}>
              No processed sources yet — import and wait for processing to finish first.
            </p>
            <Link href="/sources/new" className="btn btn-outline-custom btn-sm">
              <i className="fa-solid fa-circle-plus me-1"></i> Add a source
            </Link>
          </div>
        )}

        {ready.length > 0 && (
          <>
            <p className="mb-2 fw-medium text-uppercase" style={{ fontSize: "0.6875rem", letterSpacing: "0.05em" }}>
              Sources ({selected.size} selected)
            </p>
            <div className="row g-2">
              {ready.map((s) => (
                <div className="col-12 col-sm-6" key={s.id}>
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    className={`btn text-start p-3 w-100 border rounded-3 ${selected.has(s.id) ? "border-primary bg-primary bg-opacity-10" : ""}`}
                  >
                    <div className="d-flex align-items-center gap-2">
                      <i
                        className={`bi ${selected.has(s.id) ? "fa-solid fa-circle-check text-primary" : "fa-regular fa-circle text-muted"}`}
                      ></i>
                      <i className={`bi ${s.type === "youtube" ? "fa-brands fa-youtube" : "fa-regular fa-file"} text-muted`}></i>
                      <span className="text-truncate fw-medium">{s.title}</span>
                    </div>
                  </button>
                </div>
              ))}
            </div>

            <button
              className="btn btn-primary mt-3"
              onClick={() => mutation.mutate()}
              disabled={selected.size === 0 || mutation.isPending}
            >
              {mutation.isPending ? (
                <span className="spinner-border spinner-border-sm me-2" role="status"></span>
              ) : (
                <i className="fa-solid fa-brain me-2"></i>
              )}
              Create workspace
            </button>
          </>
        )}
      </div>
    </div>
  );
}
