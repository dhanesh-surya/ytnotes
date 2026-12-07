"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getProgram,
  createSemester,
  deleteSemester,
  createSubject,
  deleteSubject,
  updateSubject,
  launchProgram,
  listTutors,
  listStudents,
  listEnrollments,
  createEnrollment,
  deleteEnrollment,
} from "@/features/lms/api";

function AddSubject({ semesterId, tutors }: { semesterId: string; tutors: { id: string; name: string }[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", type: "theory", tutorId: "" });

  const create = useMutation({
    mutationFn: () =>
      createSubject({
        semesterId,
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        type: form.type,
        tutorId: form.tutorId || undefined,
      }),
    onSuccess: () => {
      setForm({ name: "", code: "", type: "theory", tutorId: "" });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["lms-program"] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (!open) {
    return (
      <button className="btn btn-sm btn-outline-custom mt-2" onClick={() => setOpen(true)}>
        <i className="fa-solid fa-plus me-1"></i> Add subject
      </button>
    );
  }
  return (
    <form
      className="row g-2 align-items-end mt-2"
      onSubmit={(e) => { e.preventDefault(); if (form.name.trim()) create.mutate(); }}
    >
      <div className="col-12 col-sm-4">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>Name</label>
        <input className="form-control form-control-sm" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
      </div>
      <div className="col-6 col-sm-2">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>Code</label>
        <input className="form-control form-control-sm" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} placeholder="auto" />
      </div>
      <div className="col-6 col-sm-2">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>Type</label>
        <select className="form-select form-select-sm" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
          <option value="theory">Theory</option>
          <option value="lab">Lab</option>
          <option value="project">Project</option>
        </select>
      </div>
      <div className="col-12 col-sm-2">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>Tutor</label>
        <select className="form-select form-select-sm" value={form.tutorId} onChange={(e) => setForm((f) => ({ ...f, tutorId: e.target.value }))}>
          <option value="">—</option>
          {tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <div className="col-12 col-sm-2 d-flex gap-1">
        <button className="btn btn-sm btn-primary" disabled={create.isPending}>Add</button>
        <button type="button" className="btn btn-sm btn-outline-custom" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

export default function ProgramCurriculumPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const qc = useQueryClient();
  const [nextSem, setNextSem] = useState(1);

  const { data, isPending } = useQuery({
    queryKey: ["lms-program", id],
    queryFn: () => getProgram(id).then((r) => r.program),
  });
  const { data: tutors } = useQuery({ queryKey: ["lms-tutors"], queryFn: listTutors });
  const tutorList = tutors?.items ?? [];

  const addSemester = useMutation({
    mutationFn: (n: number) => createSemester(id, n),
    onSuccess: () => { setNextSem((n) => n + 1); qc.invalidateQueries({ queryKey: ["lms-program", id] }); },
    onError: (e) => toast.error(e.message),
  });
  const removeSemester = useMutation({
    mutationFn: (sid: string) => deleteSemester(sid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-program", id] }),
    onError: (e) => toast.error(e.message),
  });
  const removeSubject = useMutation({
    mutationFn: (sid: string) => deleteSubject(sid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-program", id] }),
    onError: (e) => toast.error(e.message),
  });
  const assignTutor = useMutation({
    mutationFn: ({ subjectId, tutorId }: { subjectId: string; tutorId: string | null }) =>
      updateSubject(subjectId, { tutorId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-program", id] }),
    onError: (e) => toast.error(e.message),
  });
  const launch = useMutation({
    mutationFn: () => launchProgram(id),
    onSuccess: () => {
      toast.success("Program launched");
      qc.invalidateQueries({ queryKey: ["lms-program", id] });
      qc.invalidateQueries({ queryKey: ["lms-programs"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: students } = useQuery({ queryKey: ["lms-students"], queryFn: listStudents });
  const { data: enrollments } = useQuery({ queryKey: ["lms-enrollments", id], queryFn: () => listEnrollments(id) });
  const enrolledStudentIds = new Set((enrollments?.items ?? []).map((e) => e.studentId));
  const unenrolledStudents = (students?.items ?? []).filter((s) => !enrolledStudentIds.has(s.id));

  const enroll = useMutation({
    mutationFn: (studentId: string) => createEnrollment({ programId: id, studentId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-enrollments", id] }),
    onError: (e) => toast.error(e.message),
  });
  const unenroll = useMutation({
    mutationFn: (enrollmentId: string) => deleteEnrollment(enrollmentId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-enrollments", id] }),
    onError: (e) => toast.error(e.message),
  });

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!data) return <div className="card"><div className="card-body">Program not found.</div></div>;

  const semesters = data.semesters;
  const totalSubjects = semesters.reduce((a, s) => a + s.subjects.length, 0);

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/admin/programs" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Programs</Link>
      </div>

      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-4">
        <div className="page-header mb-0">
          <h1 className="d-flex align-items-center gap-2">
            {data.name}
            <span className={`badge ${data.status === "active" ? "bg-success" : "bg-outline-secondary"} text-uppercase`} style={{ fontSize: "0.625rem" }}>{data.status}</span>
          </h1>
          <p className="text-muted mb-0">
            {data.degree} · {new Date(data.startDate).toLocaleDateString()} → {new Date(data.endDate).toLocaleDateString()} ·{" "}
            {semesters.length} semesters · {totalSubjects} subjects
          </p>
        </div>
        {data.status !== "active" && (
          <button className="btn btn-primary" onClick={() => launch.mutate()} disabled={launch.isPending || semesters.length === 0}>
            {launch.isPending ? <span className="spinner-border spinner-border-sm me-2" role="status"></span> : <i className="fa-solid fa-rocket me-2"></i>}
            Launch course
          </button>
        )}
      </div>

      {semesters.length === 0 && (
        <div className="card mb-4"><div className="card-body text-muted">
          No semesters yet. Add one below to start building the curriculum.
        </div></div>
      )}

      <div className="d-flex flex-column gap-3 mb-4">
        {semesters.map((sem) => (
          <div className="card" key={sem.id}>
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between">
                <h6 className="fw-semibold mb-0">
                  {sem.name}
                  <span className="text-muted ms-2" style={{ fontSize: "0.75rem" }}>
                    {new Date(sem.startDate).toLocaleDateString()} → {new Date(sem.endDate).toLocaleDateString()}
                  </span>
                </h6>
                <button className="btn btn-sm btn-outline-danger" onClick={() => removeSemester.mutate(sem.id)} title="Remove semester">
                  <i className="fa-solid fa-trash"></i>
                </button>
              </div>

              {sem.subjects.length > 0 && (
                <ul className="list-group list-group-flush mt-2">
                  {sem.subjects.map((sub) => (
                    <li key={sub.id} className="list-group-item d-flex align-items-center justify-content-between px-0">
                      <span>
                        <span className="fw-medium">{sub.name}</span>
                        <span className="badge bg-outline-secondary ms-2" style={{ fontSize: "0.625rem" }}>{sub.code}</span>
                        <span className="text-uppercase text-muted ms-2" style={{ fontSize: "0.6875rem" }}>{sub.type}</span>
                      </span>
                      <span className="d-flex align-items-center gap-2">
                        <Link
                          href={`/admin/subjects/${sub.id}`}
                          className="btn btn-sm btn-outline-custom"
                          title="Manage content"
                        >
                          <i className="fa-solid fa-book-open"></i>
                        </Link>
                        <select
                          className="form-select form-select-sm"
                          style={{ maxWidth: "10rem" }}
                          value={sub.tutorId ?? ""}
                          onChange={(e) => assignTutor.mutate({ subjectId: sub.id, tutorId: e.target.value || null })}
                        >
                          <option value="">Unassigned</option>
                          {tutorList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => removeSubject.mutate(sub.id)} title="Remove subject">
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <AddSubject semesterId={sem.id} tutors={tutorList} />
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-body d-flex flex-wrap align-items-end gap-2">
          <div>
            <label className="form-label">Semester number</label>
            <input type="number" min={1} max={24} className="form-control" style={{ width: "8rem" }} value={nextSem} onChange={(e) => setNextSem(Number(e.target.value))} />
          </div>
          <button className="btn btn-outline-custom" onClick={() => addSemester.mutate(nextSem)} disabled={addSemester.isPending}>
            <i className="fa-solid fa-plus me-1"></i> Add semester
          </button>
          <small className="text-muted">Dates are calculated automatically from the program schedule.</small>
        </div>
      </div>

      <div className="card mt-4">
        <div className="card-body">
          <h6 className="fw-semibold mb-3"><i className="fa-solid fa-users me-2"></i>Enrolled students</h6>
          {(enrollments?.items ?? []).length === 0 ? (
            <p className="text-muted mb-3" style={{ fontSize: "0.8125rem" }}>No students enrolled yet.</p>
          ) : (
            <ul className="list-group list-group-flush mb-3">
              {(enrollments?.items ?? []).map((e) => {
                const student = (students?.items ?? []).find((s) => s.id === e.studentId);
                return (
                  <li key={e.id} className="list-group-item d-flex align-items-center justify-content-between px-0">
                    <span>
                      <span className="fw-medium">{student?.name ?? "Unknown"}</span>
                      <span className="text-muted ms-2" style={{ fontSize: "0.75rem" }}>{student?.email}</span>
                    </span>
                    <span className="d-flex align-items-center gap-2">
                      <span className="text-muted" style={{ fontSize: "0.8125rem" }}>{e.progress}%</span>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => unenroll.mutate(e.id)} title="Unenroll">
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {unenrolledStudents.length > 0 && (
            <div className="d-flex flex-wrap gap-2">
              {unenrolledStudents.map((s) => (
                <button
                  key={s.id}
                  className="btn btn-sm btn-outline-custom"
                  onClick={() => enroll.mutate(s.id)}
                  disabled={enroll.isPending}
                >
                  <i className="fa-solid fa-circle-plus me-1"></i> {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
