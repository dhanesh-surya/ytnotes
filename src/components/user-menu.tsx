"use client";

import { useState } from "react";
import Link from "next/link";

export function UserMenu({
  name,
  email,
  role,
  lmsRole,
}: {
  name: string;
  email: string;
  role: string;
  lmsRole: string | null;
}) {
  const [busy, setBusy] = useState(false);

  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const roleLabel =
    role === "superAdmin" ? "Super Admin" :
    role === "admin" ? "Admin" :
    lmsRole === "admin" ? "LMS Admin" :
    lmsRole === "tutor" ? "Tutor" :
    lmsRole === "student" ? "Student" : null;

  const roleBadgeClass =
    role === "superAdmin" ? "bg-danger" :
    role === "admin" ? "bg-primary" :
    lmsRole === "admin" ? "bg-primary" :
    lmsRole === "tutor" ? "bg-info text-dark" :
    lmsRole === "student" ? "bg-success" : "bg-secondary";

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      document.cookie.split(";").forEach((c) => {
        const name = c.split("=")[0].trim();
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${window.location.hostname};`;
      });
      window.location.replace("/sign-in");
    } catch {
      document.cookie.split(";").forEach((c) => {
        const name = c.split("=")[0].trim();
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${window.location.hostname};`;
      });
      window.location.replace("/sign-in");
    }
  }

  return (
    <div className="dropdown">
      <button
        className="btn btn-link text-decoration-none p-0 border-0 bg-transparent"
        type="button"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        disabled={busy}
      >
        <span
          className="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary bg-opacity-10 text-primary fw-semibold"
          style={{ width: "2rem", height: "2rem", fontSize: "0.75rem" }}
        >
          {initials || "?"}
        </span>
      </button>
      <ul className="dropdown-menu dropdown-menu-end" style={{ minWidth: "16rem" }}>
        <li className="px-3 py-2">
          <p className="mb-0 fw-medium text-truncate" style={{ fontSize: "0.875rem" }}>{name}</p>
          <p className="mb-0 text-muted text-truncate" style={{ fontSize: "0.75rem" }}>{email}</p>
          {roleLabel && (
            <span className={`badge ${roleBadgeClass} mt-1`} style={{ fontSize: "0.625rem" }}>
              {roleLabel}
            </span>
          )}
        </li>
        <li><hr className="dropdown-divider" /></li>
        {(role === "superAdmin" || role === "admin" || lmsRole === "admin") && (
          <li>
            <Link href="/admin" className="dropdown-item">
              <i className="fa-solid fa-gear fa-fw me-2"></i> Admin Panel
            </Link>
          </li>
        )}
        {role === "superAdmin" && (
          <li>
            <Link href="/super-admin" className="dropdown-item">
              <i className="fa-solid fa-table-cells-large fa-fw me-2"></i> Super Admin
            </Link>
          </li>
        )}
        {lmsRole === "tutor" && (
          <li>
            <Link href="/tutor-portal" className="dropdown-item">
              <i className="fa-solid fa-id-badge fa-fw me-2"></i> Tutor Portal
            </Link>
          </li>
        )}
        {lmsRole === "student" && (
          <li>
            <Link href="/student" className="dropdown-item">
              <i className="fa-solid fa-graduation-cap fa-fw me-2"></i> Student Portal
            </Link>
          </li>
        )}
        <li><hr className="dropdown-divider" /></li>
        <li>
          <button className="dropdown-item" onClick={signOut}>
            <i className="fa-solid fa-right-from-bracket fa-fw me-2"></i> Sign out
          </button>
        </li>
      </ul>
    </div>
  );
}

export function Logo() {
  return (
    <Link href="/dashboard" className="d-flex align-items-center gap-2 text-decoration-none fw-bold">
      <span
        className="d-inline-flex align-items-center justify-content-center text-white"
        style={{
          width: "1.75rem",
          height: "1.75rem",
          fontSize: "0.875rem",
          fontWeight: 700,
          borderRadius: "0.5rem",
          background: "linear-gradient(135deg, var(--brand-grad-a), var(--brand-grad-b))",
          boxShadow: "0 2px 10px rgb(var(--brand-rgb) / 0.35)",
        }}
      >
        L
      </span>
      <span className="fw-bold" style={{ letterSpacing: "-0.02em" }}>Lumina</span>
    </Link>
  );
}
