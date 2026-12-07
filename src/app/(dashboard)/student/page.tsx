"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { listEnrollments, listPrograms } from "@/features/lms/api";

export default function StudentPortalPage() {
  const { data: enrollments, isPending: loadingEnrollments } = useQuery({
    queryKey: ["lms-enrollments"],
    queryFn: () => listEnrollments(),
  });
  const { data: programs, isPending: loadingPrograms } = useQuery({
    queryKey: ["lms-programs"],
    queryFn: listPrograms,
  });

  const enrolledIds = new Set((enrollments?.items ?? []).map((e) => e.programId));
  const enrollmentMap = new Map((enrollments?.items ?? []).map((e) => [e.programId, e]));
  const allPrograms = programs?.items ?? [];
  const activePrograms = allPrograms.filter((p) => p.status === "active");
  const enrolled = activePrograms.filter((p) => enrolledIds.has(p.id));
  const available = activePrograms.filter((p) => !enrolledIds.has(p.id));

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-graduation-cap me-2"></i>My Programs</h1>
        <p className="text-muted mb-0">Browse your enrolled programs and available courses.</p>
      </div>

      {loadingEnrollments || loadingPrograms ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <>
          {enrolled.length > 0 && (
            <div className="mb-4">
              <h5 className="fw-semibold mb-3">Enrolled</h5>
              <div className="row g-3">
                {enrolled.map((p) => {
                  const e = enrollmentMap.get(p.id);
                  return (
                    <div className="col-12 col-sm-6 col-lg-4" key={p.id}>
                      <Link href={`/student/programs/${p.id}`} className="text-decoration-none">
                        <div className="card h-100 border-primary">
                          <div className="card-body">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                              <span className="badge bg-primary text-uppercase" style={{ fontSize: "0.625rem" }}>Enrolled</span>
                              <span className="text-muted" style={{ fontSize: "0.75rem" }}>{e?.progress ?? 0}%</span>
                            </div>
                            <div className="progress mb-2" style={{ height: "4px" }}>
                              <div className="progress-bar bg-primary" style={{ width: `${e?.progress ?? 0}%` }}></div>
                            </div>
                            <h6 className="card-title fw-semibold text-truncate-2">{p.name}</h6>
                            <p className="card-text text-muted mb-0" style={{ fontSize: "0.8125rem" }}>
                              {p.degree}
                            </p>
                          </div>
                        </div>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {available.length > 0 && (
            <div>
              <h5 className="fw-semibold mb-3">Available programs</h5>
              <div className="row g-3">
                {available.map((p) => (
                  <div className="col-12 col-sm-6 col-lg-4" key={p.id}>
                    <div className="card h-100">
                      <div className="card-body">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>{p.status}</span>
                          <span className="text-muted" style={{ fontSize: "0.75rem" }}>{p.durationMonths} mo</span>
                        </div>
                        <h6 className="card-title fw-semibold text-truncate-2">{p.name}</h6>
                        <p className="card-text text-muted mb-0" style={{ fontSize: "0.8125rem" }}>
                          {p.degree} · {p.tutorCount} tutors
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {enrolled.length === 0 && available.length === 0 && (
            <div className="card"><div className="card-body text-muted">
              No active programs available yet. Contact your administrator.
            </div></div>
          )}
        </>
      )}
    </div>
  );
}
