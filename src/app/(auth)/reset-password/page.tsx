"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      toast.error("Missing reset token — request a new link");
      return;
    }
    if (password.length < 10) {
      toast.error("Password must be at least 10 characters");
      return;
    }
    setBusy(true);
    try {
      const res = await authClient.resetPassword({ newPassword: password, token });
      if (res.error) {
        toast.error(res.error.message || "Reset failed");
        return;
      }
      toast.success("Password updated — you're signed in");
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="auth-card card">
        <div className="card-body p-4">
          <h4 className="card-title fw-semibold mb-1">Invalid or expired link</h4>
          <p className="card-text text-muted mb-3">Request a fresh password reset link.</p>
          <Link href="/forgot-password" className="fw-medium text-decoration-none">
            Send me a new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-card card">
      <div className="card-body p-4">
        <h4 className="card-title fw-semibold mb-1">Choose a new password</h4>
        <p className="card-text text-muted mb-4">At least 10 characters. All other sessions are revoked.</p>

        <form onSubmit={onSubmit}>
          <div className="mb-3">
            <label htmlFor="password" className="form-label">New password</label>
            <input
              id="password"
              type="password"
              className="form-control"
              required
              minLength={10}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary w-100"
            disabled={busy}
          >
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
