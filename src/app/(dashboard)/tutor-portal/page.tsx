"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { listTutorCourses, listStudents } from "@/features/lms/api";

export default function TutorPortalPage() {
  const { data: courses } = useQuery({ queryKey: ["lms-tutor-courses"], queryFn: listTutorCourses });
  const { data: students } = useQuery({ queryKey: ["lms-students"], queryFn: listStudents });

  const items = courses?.items ?? [];
  const draftCount = items.filter((c) => c.status === "draft").length;
  const publishedCount = items.filter((c) => c.status === "published").length;
  const totalStudents = students?.items?.length ?? 0;

  return (
    <div className="content-section">
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div className="page-header mb-0">
          <h1><i className="fa-solid fa-id-badge me-2"></i>Tutor Portal</h1>
          <p className="text-muted mb-0">Manage your courses and track student progress.</p>
        </div>
        <Link href="/tutor-portal/courses/new" className="btn btn-primary">
          <i className="fa-solid fa-circle-plus me-1"></i> New course
        </Link>
      </div>

      <div className="row g-3 mb-4">
        {[
          { label: "My courses", value: items.length, icon: "fa-solid fa-book", color: "primary" },
          { label: "Published", value: publishedCount, icon: "fa-regular fa-circle-check", color: "success" },
          { label: "Drafts", value: draftCount, icon: "fa-solid fa-pencil", color: "warning" },
          { label: "Students", value: totalStudents, icon: "fa-solid fa-users", color: "info" },
        ].map((s) => (
          <div className="col-6 col-lg-3" key={s.label}>
            <div className="card h-100">
              <div className="card-body text-center">
                <i className={`bi ${s.icon} text-${s.color}`} style={{ fontSize: "1.5rem" }}></i>
                <h4 className="fw-bold mt-2 mb-0">{s.value}</h4>
                <p className="text-muted mb-0" style={{ fontSize: "0.8125rem" }}>{s.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h5 className="fw-semibold mb-3">My courses</h5>
      {items.length === 0 ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <i className="fa-solid fa-book text-muted" style={{ fontSize: "2rem" }}></i>
            <p className="text-muted mt-2 mb-3">No courses yet. Create your first course with AI-powered content generation.</p>
            <Link href="/tutor-portal/courses/new" className="btn btn-primary">
              <i className="fa-solid fa-circle-plus me-1"></i> Create course
            </Link>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {items.map((c) => (
            <div className="col-12 col-sm-6 col-lg-4" key={c.id}>
              <Link href={`/tutor-portal/courses/${c.id}`} className="text-decoration-none">
                <div className="card h-100">
                  <div className="card-body">
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <span className={`badge ${
                        c.status === "published" ? "bg-success" :
                        c.status === "ready" ? "bg-primary" :
                        c.status === "processing" ? "bg-warning" :
                        "bg-outline-secondary"
                      } text-uppercase`} style={{ fontSize: "0.625rem" }}>{c.status}</span>
                      <span className="text-muted" style={{ fontSize: "0.75rem" }}>{c.unitCount} units</span>
                    </div>
                    <h6 className="card-title fw-semibold">{c.title}</h6>
                    <p className="card-text text-muted mb-0" style={{ fontSize: "0.8125rem" }}>
                      {c.sourceCount} sources · {c.totalWords.toLocaleString()} words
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
