"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createInstitution } from "@/features/lms/api";

export function InstitutionSetup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setBusy(true);
    try {
      await createInstitution(name.trim());
      toast.success("Institution created");
      router.push("/admin");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create institution");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: "32rem" }}>
      <div className="card-body">
        <h5 className="card-title fw-semibold">Create your institution</h5>
        <p className="card-text text-muted">
          You&rsquo;ll become its administrator. Then add departments, tutors, students and programs.
        </p>
        <form onSubmit={onSubmit} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="inst-name" className="form-label">Institution name</label>
            <input
              id="inst-name"
              className="form-control"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ednara University"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy || name.trim().length < 2}>
            {busy ? <span className="spinner-border spinner-border-sm me-2" role="status"></span> : <i className="fa-solid fa-building me-2"></i>}
            Create institution
          </button>
        </form>
      </div>
    </div>
  );
}
