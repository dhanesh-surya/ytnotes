"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listTutors, createTutor, deleteTutor, listDepartments } from "@/features/lms/api";

export default function TutorsAdminPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", password: "", employeeId: "", faculty: "", departmentId: "" });
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);

  const { data, isPending } = useQuery({ queryKey: ["lms-tutors"], queryFn: listTutors });
  const { data: depts } = useQuery({ queryKey: ["lms-departments"], queryFn: listDepartments });

  const create = useMutation({
    mutationFn: () =>
      createTutor({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password.trim() || undefined,
        employeeId: form.employeeId.trim() || undefined,
        faculty: form.faculty.trim() || undefined,
        departmentId: form.departmentId || undefined,
      }),
    onSuccess: (res) => {
      const creds = (res as { credentials?: { email: string; password: string } | null }).credentials;
      if (creds) {
        setCreatedCredentials(creds);
        toast.success("Tutor added with login credentials");
      } else {
        toast.success("Tutor added (directory only — no login created)");
      }
      setForm({ name: "", email: "", password: "", employeeId: "", faculty: "", departmentId: "" });
      qc.invalidateQueries({ queryKey: ["lms-tutors"] });
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteTutor(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-tutors"] }),
    onError: (e) => toast.error(e.message),
  });

  const items = data?.items ?? [];

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/admin" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Admin</Link>
      </div>
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-id-badge me-2"></i>Tutors</h1>
        <p className="text-muted mb-0">Add tutors with login credentials so they can create courses.</p>
      </div>

      {createdCredentials && (
        <div className="alert alert-success mb-4">
          <div className="d-flex align-items-start justify-content-between">
            <div>
              <h6 className="fw-semibold mb-1">Tutor created — share these credentials:</h6>
              <p className="mb-1"><strong>Email:</strong> {createdCredentials.email}</p>
              <p className="mb-0"><strong>Password:</strong> <code>{createdCredentials.password}</code></p>
              <p className="text-muted mt-2 mb-0" style={{ fontSize: "0.8125rem" }}>
                The tutor can now sign in at <strong>/sign-in</strong> and access the Tutor Portal to create courses.
              </p>
            </div>
            <button className="btn btn-sm btn-outline-success" onClick={() => setCreatedCredentials(null)}>Dismiss</button>
          </div>
        </div>
      )}

      <div className="card mb-4">
        <div className="card-body">
          <form
            className="row g-2 align-items-end"
            onSubmit={(e) => { e.preventDefault(); if (form.name.trim() && form.email.trim()) create.mutate(); }}
          >
            <div className="col-12 col-sm-3">
              <label className="form-label">Name</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="col-12 col-sm-3">
              <label className="form-label">Email</label>
              <input type="email" className="form-control" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
            </div>
            <div className="col-12 col-sm-3">
              <label className="form-label">Password <span className="text-muted">(min 10 chars)</span></label>
              <input
                type="text"
                className="form-control"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Leave blank for directory only"
              />
            </div>
            <div className="col-6 col-sm-2">
              <label className="form-label">Employee ID</label>
              <input className="form-control" value={form.employeeId} onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))} />
            </div>
            <div className="col-6 col-sm-2">
              <label className="form-label">Dept</label>
              <select className="form-select" value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}>
                <option value="">—</option>
                {(depts?.items ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="col-12">
              <button className="btn btn-primary" disabled={create.isPending}>
                <i className="fa-solid fa-plus me-1"></i> Add tutor
              </button>
              <small className="text-muted ms-2">Set a password to give them login access</small>
            </div>
          </form>
        </div>
      </div>

      {isPending ? (
        <p className="text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="card"><div className="card-body text-muted">No tutors yet.</div></div>
      ) : (
        <div className="card">
          <ul className="list-group list-group-flush">
            {items.map((t) => (
              <li key={t.id} className="list-group-item d-flex align-items-center justify-content-between">
                <span>
                  <span className="fw-medium">{t.name}</span>
                  <span className="text-muted ms-2" style={{ fontSize: "0.8125rem" }}>{t.email}</span>
                  {t.hasLogin ? (
                    <span className="badge bg-success ms-2" style={{ fontSize: "0.5625rem" }}>Has login</span>
                  ) : (
                    <span className="badge bg-outline-secondary ms-2" style={{ fontSize: "0.5625rem" }}>Directory only</span>
                  )}
                  {t.subjectCount > 0 && <span className="badge bg-outline-secondary ms-2" style={{ fontSize: "0.625rem" }}>{t.subjectCount} subjects</span>}
                </span>
                <button className="btn btn-sm btn-outline-danger" onClick={() => remove.mutate(t.id)} title="Delete"><i className="fa-solid fa-trash"></i></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
