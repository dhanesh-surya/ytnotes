"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { createProgram, listDepartments, listTutors } from "@/features/lms/api";

export default function NewProgramPage() {
  const router = useRouter();
  const { data: depts } = useQuery({ queryKey: ["lms-departments"], queryFn: listDepartments });
  const { data: tutors } = useQuery({ queryKey: ["lms-tutors"], queryFn: listTutors });

  const [form, setForm] = useState({
    degree: "",
    name: "",
    termType: "semester",
    durationMonths: "24",
    startDate: new Date().toISOString().slice(0, 10),
    departmentId: "",
  });
  const [tutorIds, setTutorIds] = useState<Set<string>>(new Set());

  const create = useMutation({
    mutationFn: () =>
      createProgram({
        degree: form.degree.trim(),
        name: form.name.trim(),
        termType: form.termType,
        durationMonths: Number(form.durationMonths),
        startDate: form.startDate,
        departmentId: form.departmentId || undefined,
        tutorIds: [...tutorIds],
      }),
    onSuccess: ({ program }) => {
      toast.success("Program created — now build the curriculum");
      router.push(`/admin/programs/${program.id}`);
    },
    onError: (e) => toast.error(e.message),
  });

  function toggleTutor(id: string) {
    setTutorIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const valid = form.degree.trim() && form.name.trim() && Number(form.durationMonths) >= 1 && form.startDate;

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/admin/programs" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Programs</Link>
      </div>
      <div className="page-header mb-4">
        <h1>New program</h1>
        <p className="text-muted mb-0">Step 1 of 2 — program details. Curriculum comes next.</p>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <form
            className="row g-3"
            onSubmit={(e) => { e.preventDefault(); if (valid) create.mutate(); }}
          >
            <div className="col-12 col-sm-6">
              <label className="form-label">Degree</label>
              <input className="form-control" value={form.degree} onChange={(e) => setForm((f) => ({ ...f, degree: e.target.value }))} placeholder="B.Tech" required />
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label">Program name</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Computer Science" required />
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label">Department</label>
              <select className="form-select" value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}>
                <option value="">—</option>
                {(depts?.items ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="col-6 col-sm-3">
              <label className="form-label">Term type</label>
              <select className="form-select" value={form.termType} onChange={(e) => setForm((f) => ({ ...f, termType: e.target.value }))}>
                <option value="semester">Semester</option>
                <option value="annual">Annual</option>
                <option value="trimester">Trimester</option>
              </select>
            </div>
            <div className="col-6 col-sm-3">
              <label className="form-label">Duration (months)</label>
              <input type="number" min={1} max={72} className="form-control" value={form.durationMonths} onChange={(e) => setForm((f) => ({ ...f, durationMonths: e.target.value }))} required />
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label">Start date</label>
              <input type="date" className="form-control" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} required />
            </div>

            <div className="col-12">
              <label className="form-label">Assign tutors</label>
              {(tutors?.items ?? []).length === 0 ? (
                <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                  No tutors yet — <Link href="/admin/tutors">add tutors</Link> to assign them here or later.
                </p>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {(tutors?.items ?? []).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTutor(t.id)}
                      className={`btn btn-sm rounded-pill ${tutorIds.has(t.id) ? "btn-primary" : "btn-outline-custom"}`}
                    >
                      <i className={`bi ${tutorIds.has(t.id) ? "fa-solid fa-circle-check" : "fa-regular fa-circle"} me-1`}></i>
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="col-12">
              <button type="submit" className="btn btn-primary" disabled={create.isPending || !valid}>
                {create.isPending ? <span className="spinner-border spinner-border-sm me-2" role="status"></span> : <i className="fa-solid fa-arrow-right me-2"></i>}
                Continue to curriculum
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
