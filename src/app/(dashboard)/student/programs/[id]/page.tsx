"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getProgram } from "@/features/lms/api";

export default function StudentProgramPage() {
  const params = useParams<{ id: string }>();
  const { data, isPending } = useQuery({
    queryKey: ["lms-program", params.id],
    queryFn: () => getProgram(params.id).then((r) => r.program),
  });

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!data) return <div className="card"><div className="card-body">Program not found.</div></div>;

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/student" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> My Programs</Link>
      </div>
      <div className="page-header mb-4">
        <h1>{data.name}</h1>
        <p className="text-muted mb-0">
          {data.degree} · {new Date(data.startDate).toLocaleDateString()} → {new Date(data.endDate).toLocaleDateString()}
        </p>
      </div>

      {data.semesters.length === 0 ? (
        <div className="card"><div className="card-body text-muted">No content available yet.</div></div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {data.semesters.map((sem) => (
            <div className="card" key={sem.id}>
              <div className="card-body">
                <h6 className="fw-semibold mb-2">
                  {sem.name}
                  <span className="text-muted ms-2" style={{ fontSize: "0.75rem" }}>
                    {new Date(sem.startDate).toLocaleDateString()} → {new Date(sem.endDate).toLocaleDateString()}
                  </span>
                </h6>
                {sem.subjects.length > 0 ? (
                  <div className="d-flex flex-wrap gap-2">
                    {sem.subjects.map((sub) => (
                      <Link
                        key={sub.id}
                        href={`/student/subjects/${sub.id}`}
                        className="btn btn-outline-custom btn-sm text-start"
                      >
                        <span className="fw-medium">{sub.name}</span>
                        <span className="d-block text-muted" style={{ fontSize: "0.6875rem" }}>{sub.code}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted mb-0" style={{ fontSize: "0.8125rem" }}>No subjects added yet.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
