"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listDepartments, createDepartment, deleteDepartment } from "@/features/lms/api";

export default function DepartmentsAdminPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  const { data, isPending } = useQuery({ queryKey: ["lms-departments"], queryFn: listDepartments });
  const create = useMutation({
    mutationFn: () => createDepartment({ name: name.trim(), code: code.trim() || undefined }),
    onSuccess: () => {
      setName("");
      setCode("");
      toast.success("Department added");
      qc.invalidateQueries({ queryKey: ["lms-departments"] });
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-departments"] }),
    onError: (e) => toast.error(e.message),
  });

  const items = data?.items ?? [];

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/admin" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Admin</Link>
      </div>
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-sitemap me-2"></i>Departments</h1>
        <p className="text-muted mb-0">Organize your institution&rsquo;s academic departments.</p>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <form
            className="d-flex flex-column flex-sm-row gap-2 align-items-sm-end"
            onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}
          >
            <div className="flex-grow-1">
              <label className="form-label">Name</label>
              <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Computer Science" required />
            </div>
            <div style={{ maxWidth: "10rem" }}>
              <label className="form-label">Code</label>
              <input className="form-control" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CSE" />
            </div>
            <button className="btn btn-primary" disabled={create.isPending || !name.trim()}>
              <i className="fa-solid fa-plus me-1"></i> Add
            </button>
          </form>
        </div>
      </div>

      {isPending ? (
        <p className="text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="card"><div className="card-body text-muted">No departments yet.</div></div>
      ) : (
        <div className="card">
          <ul className="list-group list-group-flush">
            {items.map((d) => (
              <li key={d.id} className="list-group-item d-flex align-items-center justify-content-between">
                <span>
                  <span className="fw-medium">{d.name}</span>
                  {d.code && <span className="badge bg-outline-secondary ms-2" style={{ fontSize: "0.625rem" }}>{d.code}</span>}
                </span>
                <button className="btn btn-sm btn-outline-danger" onClick={() => remove.mutate(d.id)} title="Delete"><i className="fa-solid fa-trash"></i></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
