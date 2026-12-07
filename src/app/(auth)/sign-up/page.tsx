"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authClient, useSession } from "@/lib/auth/client";

export default function SignUpPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const { data: session, isPending } = useSession();
  useEffect(() => {
    if (!isPending && session?.user) router.replace("/dashboard");
  }, [isPending, session, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 10) {
      toast.error("Password must be at least 10 characters");
      return;
    }
    setBusy(true);
    try {
      const res = await authClient.signUp.email({
        name: form.name || form.email.split("@")[0],
        email: form.email,
        password: form.password,
        callbackURL: "/dashboard",
      });
      if (res.error) {
        toast.error(res.error.message || "Sign up failed");
        return;
      }
      toast.success("Account created successfully");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : "Sign up failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-card card">
      <div className="card-body p-4">
        <h4 className="card-title fw-semibold mb-1">Create your workspace</h4>
        <p className="card-text text-muted mb-4">Import a video, and start learning actively.</p>

        <form onSubmit={onSubmit}>
          <div className="mb-3">
            <label htmlFor="name" className="form-label">Name</label>
            <input
              id="name"
              type="text"
              className="form-control"
              required
              autoComplete="name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="mb-3">
            <label htmlFor="email" className="form-label">Email</label>
            <input
              id="email"
              type="email"
              className="form-control"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="mb-3">
            <label htmlFor="password" className="form-label">Password</label>
            <input
              id="password"
              type="password"
              className="form-control"
              required
              minLength={10}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            <small className="text-muted">At least 10 characters.</small>
          </div>
          <button
            type="submit"
            className="btn btn-primary w-100"
            disabled={busy}
          >
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="text-center text-muted mt-4" style={{ fontSize: "0.875rem" }}>
          Already have an account?{" "}
          <Link href="/sign-in" className="fw-medium text-decoration-none">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
