"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  listUnits,
  getUnit,
  markProgress,
  listProgress,
} from "@/features/lms/api";

function ResourceRow({ resource, isCompleted, onToggle }: {
  resource: { id: string; title: string; type: string; url?: string; content?: string };
  isCompleted: boolean;
  onToggle: () => void;
}) {
  const iconClass =
    resource.type === "video" ? "fa-solid fa-video" :
    resource.type === "audio" ? "fa-solid fa-microphone" :
    resource.type === "url" ? "fa-solid fa-link" :
    resource.type === "file" ? "fa-regular fa-file" :
    "fa-solid fa-file-lines";

  return (
    <li className="list-group-item d-flex align-items-center justify-content-between px-0">
      <span className="d-flex align-items-center gap-2">
        <i className={`${iconClass} text-muted`}></i>
        <span>{resource.title}</span>
        <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.5625rem" }}>{resource.type}</span>
        {resource.url && (
          <a href={resource.url} target="_blank" rel="noopener noreferrer" className="text-muted" style={{ fontSize: "0.75rem" }}>
            <i className="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        )}
      </span>
      <button
        className={`btn btn-sm ${isCompleted ? "btn-success" : "btn-outline-custom"}`}
        onClick={onToggle}
        title={isCompleted ? "Mark incomplete" : "Mark complete"}
      >
        <i className={`bi ${isCompleted ? "fa-solid fa-circle-check" : "fa-regular fa-circle"}`}></i>
      </button>
    </li>
  );
}

export default function StudentSubjectPage() {
  const params = useParams<{ id: string }>();
  const subjectId = params.id;
  const qc = useQueryClient();
  const [expandedUnit, setExpandedUnit] = useState<string | null>(null);

  const { data: unitsData, isPending } = useQuery({
    queryKey: ["lms-subject-units", subjectId],
    queryFn: () => listUnits(subjectId),
  });

  const { data: progressData } = useQuery({
    queryKey: ["lms-progress"],
    queryFn: () => listProgress(),
  });

  const toggleProgress = useMutation({
    mutationFn: ({ resourceId, completed }: { resourceId: string; completed: boolean }) =>
      markProgress({ resourceId, completed }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-progress"] }),
    onError: (e) => toast.error(e.message),
  });

  const units = unitsData?.items ?? [];
  const completedResources = new Set(
    (progressData?.items ?? []).filter((p) => p.completed).map((p) => p.resourceId)
  );

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/student" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> My Programs</Link>
      </div>
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-book-open me-2"></i>Subject content</h1>
        <p className="text-muted mb-0">Work through each unit and mark resources as complete.</p>
      </div>

      {isPending ? (
        <p className="text-muted">Loading…</p>
      ) : units.length === 0 ? (
        <div className="card"><div className="card-body text-muted">No content available yet.</div></div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {units.map((u) => {
            const isExpanded = expandedUnit === u.id;
            return (
              <div className="card" key={u.id}>
                <div
                  className="card-body cursor-pointer"
                  onClick={() => setExpandedUnit(isExpanded ? null : u.id)}
                >
                  <div className="d-flex align-items-center justify-content-between">
                    <h6 className="fw-semibold mb-0">
                      <span className="text-muted me-2" style={{ fontSize: "0.75rem" }}>#{u.order + 1}</span>
                      {u.title}
                    </h6>
                    <i className={`fa-solid fa-chevron-${isExpanded ? "up" : "down"} text-muted`}></i>
                  </div>
                </div>
                {isExpanded && (
                  <UnitResources
                    unitId={u.id}
                    completedResources={completedResources}
                    onToggle={(resourceId, completed) => toggleProgress.mutate({ resourceId, completed })}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function UnitResources({ unitId, completedResources, onToggle }: {
  unitId: string;
  completedResources: Set<string>;
  onToggle: (resourceId: string, completed: boolean) => void;
}) {
  const { data } = useQuery({
    queryKey: ["lms-unit", unitId],
    queryFn: () => getUnit(unitId),
  });
  const resources = data?.resources ?? [];

  if (resources.length === 0) {
    return (
      <div className="card-body border-top pt-3">
        <p className="text-muted mb-0" style={{ fontSize: "0.8125rem" }}>No resources in this unit yet.</p>
      </div>
    );
  }

  return (
    <ul className="list-group list-group-flush border-top">
      {resources.map((r) => (
        <ResourceRow
          key={r.id}
          resource={r}
          isCompleted={completedResources.has(r.id)}
          onToggle={() => onToggle(r.id, !completedResources.has(r.id))}
        />
      ))}
    </ul>
  );
}
