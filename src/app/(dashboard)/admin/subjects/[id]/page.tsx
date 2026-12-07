"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getUnit,
  listUnits,
  createUnit,
  deleteUnit,
  createResource,
  deleteResource,
} from "@/features/lms/api";

function ResourceForm({ unitId, onDone }: { unitId: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ title: "", type: "text", url: "", content: "" });

  const create = useMutation({
    mutationFn: () =>
      createResource({
        unitId,
        title: form.title.trim(),
        type: form.type,
        url: form.url.trim() || undefined,
        content: form.content.trim() || undefined,
      }),
    onSuccess: () => {
      setForm({ title: "", type: "text", url: "", content: "" });
      qc.invalidateQueries({ queryKey: ["lms-unit"] });
      onDone();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form
      className="row g-2 align-items-end mt-2"
      onSubmit={(e) => { e.preventDefault(); if (form.title.trim()) create.mutate(); }}
    >
      <div className="col-12 col-sm-5">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>Title</label>
        <input className="form-control form-control-sm" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
      </div>
      <div className="col-6 col-sm-2">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>Type</label>
        <select className="form-select form-select-sm" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
          <option value="text">Text</option>
          <option value="url">URL</option>
          <option value="video">Video</option>
          <option value="audio">Audio</option>
          <option value="file">File</option>
        </select>
      </div>
      <div className="col-12 col-sm-5">
        <label className="form-label" style={{ fontSize: "0.75rem" }}>
          {form.type === "text" ? "Content" : "URL"}
        </label>
        {form.type === "text" ? (
          <textarea
            className="form-control form-control-sm"
            rows={2}
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
          />
        ) : (
          <input className="form-control form-control-sm" value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} placeholder="https://..." />
        )}
      </div>
      <div className="col-12 d-flex gap-2">
        <button className="btn btn-sm btn-primary" disabled={create.isPending}>Add resource</button>
        <button type="button" className="btn btn-sm btn-outline-custom" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function ResourceList({ unitId }: { unitId: string }) {
  const { data } = useQuery({
    queryKey: ["lms-unit", unitId],
    queryFn: () => getUnit(unitId),
  });
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const remove = useMutation({
    mutationFn: (rid: string) => deleteResource(rid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-unit", unitId] }),
    onError: (e) => toast.error(e.message),
  });

  const resources = data?.resources ?? [];

  return (
    <div className="mt-2">
      {resources.length > 0 ? (
        <ul className="list-group list-group-flush">
          {resources.map((r) => (
            <li key={r.id} className="list-group-item d-flex align-items-center justify-content-between px-0" style={{ fontSize: "0.875rem" }}>
              <span className="d-flex align-items-center gap-2">
                <i className={`bi ${
                  r.type === "video" ? "fa-solid fa-video" :
                  r.type === "audio" ? "fa-solid fa-microphone" :
                  r.type === "url" ? "fa-solid fa-link" :
                  r.type === "file" ? "fa-regular fa-file" :
                  "fa-solid fa-file-lines"
                }`}></i>
                <span>{r.title}</span>
                <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.5625rem" }}>{r.type}</span>
              </span>
              <button className="btn btn-sm btn-outline-danger" onClick={() => remove.mutate(r.id)} title="Remove">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted mb-0" style={{ fontSize: "0.8125rem" }}>No resources yet.</p>
      )}
      {!showForm ? (
        <button className="btn btn-sm btn-outline-custom mt-2" onClick={() => setShowForm(true)}>
          <i className="fa-solid fa-plus me-1"></i> Add resource
        </button>
      ) : (
        <ResourceForm unitId={unitId} onDone={() => setShowForm(false)} />
      )}
    </div>
  );
}

export default function SubjectDetailPage() {
  const params = useParams<{ id: string }>();
  const subjectId = params.id;
  const qc = useQueryClient();
  const [newTitle, setNewTitle] = useState("");

  const { data, isPending } = useQuery({
    queryKey: ["lms-subject-units", subjectId],
    queryFn: () => listUnits(subjectId),
  });

  const addUnit = useMutation({
    mutationFn: () => createUnit({ subjectId, title: newTitle.trim() }),
    onSuccess: () => { setNewTitle(""); qc.invalidateQueries({ queryKey: ["lms-subject-units", subjectId] }); },
    onError: (e) => toast.error(e.message),
  });
  const removeUnit = useMutation({
    mutationFn: (uid: string) => deleteUnit(uid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lms-subject-units", subjectId] }),
    onError: (e) => toast.error(e.message),
  });

  const units = data?.items ?? [];

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/admin/programs" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Programs</Link>
      </div>
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-book-open me-2"></i>Subject content</h1>
        <p className="text-muted mb-0">Add units and learning resources for this subject.</p>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <form
            className="d-flex gap-2"
            onSubmit={(e) => { e.preventDefault(); if (newTitle.trim()) addUnit.mutate(); }}
          >
            <input
              className="form-control"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Unit title (e.g. 'Introduction to Variables')"
              required
            />
            <button className="btn btn-primary text-nowrap" disabled={addUnit.isPending || !newTitle.trim()}>
              <i className="fa-solid fa-plus me-1"></i> Add unit
            </button>
          </form>
        </div>
      </div>

      {isPending ? (
        <p className="text-muted">Loading…</p>
      ) : units.length === 0 ? (
        <div className="card"><div className="card-body text-muted">No units yet. Add one above to start building content.</div></div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {units.map((u) => (
            <div className="card" key={u.id}>
              <div className="card-body">
                <div className="d-flex align-items-center justify-content-between">
                  <h6 className="fw-semibold mb-0">
                    <span className="text-muted me-2" style={{ fontSize: "0.75rem" }}>#{u.order + 1}</span>
                    {u.title}
                    <span className="badge bg-outline-secondary ms-2" style={{ fontSize: "0.5625rem" }}>{u.resourceCount} resources</span>
                  </h6>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => removeUnit.mutate(u.id)} title="Delete unit">
                    <i className="fa-solid fa-trash"></i>
                  </button>
                </div>
                <ResourceList unitId={u.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
