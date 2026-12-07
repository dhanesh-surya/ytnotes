"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { createTutorCourse } from "@/features/lms/api";

export default function NewTutorCoursePage() {
  const router = useRouter();
  const [form, setForm] = useState({ title: "", description: "" });

  const create = useMutation({
    mutationFn: () => createTutorCourse({ title: form.title.trim(), description: form.description.trim() || undefined }),
    onSuccess: ({ course }) => {
      toast.success("Course created — now add sources");
      router.push(`/tutor-portal/courses/${course.id}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const valid = form.title.trim().length >= 2;

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/tutor-portal" className="btn btn-link btn-sm text-decoration-none p-0"><i className="fa-solid fa-arrow-left me-1"></i> Portal</Link>
      </div>
      <div className="page-header mb-4">
        <h1>New course</h1>
        <p className="text-muted mb-0">Create a course and add sources for AI-powered content generation.</p>
      </div>

      <div className="card" style={{ maxWidth: "40rem" }}>
        <div className="card-body">
          <form
            onSubmit={(e) => { e.preventDefault(); if (valid) create.mutate(); }}
          >
            <div className="mb-3">
              <label className="form-label">Course title</label>
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Introduction to Machine Learning"
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label">Description <span className="text-muted">(optional)</span></label>
              <textarea
                className="form-control"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Brief description of the course content and goals"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={create.isPending || !valid}>
              {create.isPending ? <span className="spinner-border spinner-border-sm me-2" role="status"></span> : <i className="fa-solid fa-arrow-right me-2"></i>}
              Create course
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
