"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { authClient, signIn, useSession } from "@/lib/auth/client";

function SignInForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const next = params.get("next") || "/dashboard";

  // DB-validated session check: only a real session bounces the user away, so
  // a stale cookie (which the proxy can't validate) can never cause a loop.
  const { data: session, isPending } = useSession();
  useEffect(() => {
    if (!isPending && session?.user) router.replace(next);
  }, [isPending, session, router, next]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await signIn.email({ email, password, callbackURL: next });
      if (res.error) {
        const status = (res.error as { status?: number }).status;
        const msg = res.error.message || "Sign in failed";
        toast.error(status === 403 ? "Check your inbox — confirm your email first" : msg);
      } else {
        window.location.assign(next);
      }
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : "Sign in failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setBusy(true);
    try {
      await authClient.signIn.social({ provider: "google", callbackURL: next });
    } catch {
      toast.error("Google sign-in failed");
      setBusy(false);
    }
  }

  return (
    <div className="auth-card card">
      <div className="card-body p-4">
        <h4 className="card-title fw-semibold mb-1">Welcome back</h4>
        <p className="card-text text-muted mb-4">Sign in to continue learning.</p>

        <form onSubmit={onSubmit}>
          <div className="mb-3">
            <label htmlFor="email" className="form-label">Email</label>
            <input
              id="email"
              type="email"
              className="form-control"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="mb-3">
            <div className="d-flex align-items-center justify-content-between">
              <label htmlFor="password" className="form-label mb-0">Password</label>
              <Link href="/forgot-password" className="text-muted" style={{ fontSize: "0.75rem" }}>
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              className="form-control"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary w-100"
            disabled={busy}
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {googleEnabled && (
          <>
            <div className="d-flex align-items-center gap-3 my-3">
              <hr className="flex-grow-1" />
              <small className="text-muted">or</small>
              <hr className="flex-grow-1" />
            </div>
            <button
              type="button"
              className="btn btn-outline-custom w-100"
              onClick={onGoogle}
              disabled={busy}
            >
              <i className="fa-brands fa-google me-2"></i>
              Continue with Google
            </button>
          </>
        )}

        <p className="text-center text-muted mt-4" style={{ fontSize: "0.875rem" }}>
          New here?{" "}
          <Link href="/sign-up" className="fw-medium text-decoration-none">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1"} />
    </Suspense>
  );
}
