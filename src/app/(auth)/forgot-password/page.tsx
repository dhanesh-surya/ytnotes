"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      });
      if (res.error) {
        toast.error(res.error.message || "Could not send reset link");
        return;
      }
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-card card">
      <div className="card-body p-4">
        <h4 className="card-title fw-semibold mb-1">Reset your password</h4>
        <p className="card-text text-muted mb-4">
          {sent
            ? "If that account exists, a reset link is on its way."
            : "Enter your email and we'll send a reset link."}
        </p>

        {sent ? (
          <button
            type="button"
            className="btn btn-outline-custom w-100"
            onClick={() => setSent(false)}
          >
            Use a different email
          </button>
        ) : (
          <form onSubmit={onSubmit}>
            <div className="mb-3">
              <label htmlFor="email" className="form-label">Email</label>
              <input
                id="email"
                type="email"
                className="form-control"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary w-100"
              disabled={busy}
            >
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}

        <p className="text-center text-muted mt-4" style={{ fontSize: "0.875rem" }}>
          <Link href="/sign-in" className="fw-medium text-decoration-none">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
