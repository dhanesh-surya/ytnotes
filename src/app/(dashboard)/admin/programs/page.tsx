"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { listPrograms } from "@/features/lms/api";

export default function ProgramsAdminPage() {
  const { data, isPending } = useQuery({ queryKey: ["lms-programs"], queryFn: listPrograms });
  const items = data?.items ?? [];

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/admin" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Admin</Link>
      </div>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div className="page-header mb-0">
          <h1><i className="fa-solid fa-graduation-cap me-2"></i>Programs</h1>
          <p className="text-muted mb-0">Courses/programs and their curriculum.</p>
        </div>
        <Link href="/admin/programs/new" className="btn btn-primary"><i className="fa-solid fa-circle-plus me-1"></i> New program</Link>
      </div>

      {isPending ? (
        <p className="text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="card"><div className="card-body text-muted">No programs yet. Create one to start building a curriculum.</div></div>
      ) : (
        <div className="row g-3">
          {items.map((p) => (
            <div className="col-12 col-sm-6 col-lg-4" key={p.id}>
              <Link href={`/admin/programs/${p.id}`} className="text-decoration-none">
                <div className="card h-100">
                  <div className="card-body">
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>{p.status}</span>
                      <span className="text-muted" style={{ fontSize: "0.75rem" }}>{p.durationMonths} mo</span>
                    </div>
                    <h6 className="card-title fw-semibold text-truncate-2">{p.name}</h6>
                    <p className="card-text text-muted mb-0" style={{ fontSize: "0.8125rem" }}>
                      {p.degree} · {new Date(p.startDate).toLocaleDateString()} → {new Date(p.endDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
