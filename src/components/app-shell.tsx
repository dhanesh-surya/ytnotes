"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import { Logo, UserMenu } from "@/components/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  soon?: boolean;
}

const WORKSPACE: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "fa-solid fa-gauge-high" },
  { href: "/sources/new", label: "Add source", icon: "fa-solid fa-circle-plus" },
];

const LIBRARY: NavItem[] = [
  { href: "/courses", label: "Courses", icon: "fa-solid fa-layer-group" },
  { href: "/short-notes", label: "Short Notes", icon: "fa-solid fa-bolt-lightning" },
  { href: "/notes", label: "Notes", icon: "fa-solid fa-file-lines" },
  { href: "/flashcards", label: "Flashcards", icon: "fa-solid fa-book" },
  { href: "/quizzes", label: "Quizzes", icon: "fa-solid fa-bolt" },
  { href: "/saved", label: "Saved", icon: "fa-regular fa-bookmark" },
];

const LEARN: NavItem[] = [
  { href: "/tutor", label: "AI Tutor", icon: "fa-solid fa-message" },
  { href: "/research", label: "Research", icon: "fa-solid fa-brain" },
  { href: "/analytics", label: "Analytics", icon: "fa-solid fa-chart-column" },
];

const PORTAL_STUDENT: NavItem[] = [
  { href: "/student", label: "Student Portal", icon: "fa-solid fa-graduation-cap" },
];

const PORTAL_TUTOR: NavItem[] = [
  { href: "/tutor-portal", label: "Tutor Portal", icon: "fa-solid fa-id-badge" },
];

const PORTAL_BOTH: NavItem[] = [
  { href: "/student", label: "Student Portal", icon: "fa-solid fa-graduation-cap" },
  { href: "/tutor-portal", label: "Tutor Portal", icon: "fa-solid fa-id-badge" },
];

const ADMIN: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "fa-solid fa-gauge-high" },
  { href: "/admin/programs", label: "Programs", icon: "fa-solid fa-graduation-cap" },
  { href: "/admin/departments", label: "Departments", icon: "fa-solid fa-sitemap" },
  { href: "/admin/tutors", label: "Tutors", icon: "fa-solid fa-id-badge" },
  { href: "/admin/students", label: "Students", icon: "fa-solid fa-users" },
];

const SUPER_ADMIN: NavItem[] = [
  { href: "/super-admin", label: "Overview", icon: "fa-solid fa-table-cells-large" },
  { href: "/admin", label: "Institution Admin", icon: "fa-solid fa-gauge-high" },
  { href: "/admin/tutors", label: "All Tutors", icon: "fa-solid fa-id-badge" },
  { href: "/admin/students", label: "All Students", icon: "fa-solid fa-users" },
  { href: "/admin/programs", label: "All Programs", icon: "fa-solid fa-graduation-cap" },
  { href: "/admin/departments", label: "All Departments", icon: "fa-solid fa-sitemap" },
];

type UserRole = string;

function getNavSections(role: UserRole, lmsRole: string | null) {
  const isSuperAdmin = role === "superAdmin";
  const isAdmin = role === "admin" || isSuperAdmin || lmsRole === "admin";
  const isTutor = lmsRole === "tutor" || isAdmin;
  const isStudent = lmsRole === "student";

  const sections: { title: string; items: NavItem[] }[] = [];

  if (isSuperAdmin) {
    sections.push({ title: "Super Admin", items: SUPER_ADMIN });
    sections.push({ title: "Workspace", items: WORKSPACE });
    sections.push({ title: "Library", items: LIBRARY });
    sections.push({ title: "Learn", items: LEARN });
    sections.push({ title: "Portals", items: PORTAL_BOTH });
  } else if (isAdmin) {
    sections.push({ title: "Administration", items: ADMIN });
    sections.push({ title: "Workspace", items: WORKSPACE });
    sections.push({ title: "Library", items: LIBRARY });
    sections.push({ title: "Learn", items: LEARN });
    sections.push({ title: "Portals", items: PORTAL_BOTH });
  } else if (isTutor) {
    sections.push({ title: "Workspace", items: WORKSPACE });
    sections.push({ title: "Library", items: LIBRARY });
    sections.push({ title: "Learn", items: LEARN });
    sections.push({ title: "Portal", items: PORTAL_TUTOR });
  } else if (isStudent) {
    sections.push({ title: "Workspace", items: WORKSPACE });
    sections.push({ title: "Library", items: LIBRARY });
    sections.push({ title: "Learn", items: LEARN });
    sections.push({ title: "Portal", items: PORTAL_STUDENT });
  } else {
    sections.push({ title: "Workspace", items: WORKSPACE });
    sections.push({ title: "Library", items: LIBRARY });
    sections.push({ title: "Learn", items: LEARN });
  }

  return sections;
}

function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

  if (item.soon) {
    return (
      <span
        className="sidebar-link text-muted cursor-not-allowed"
        title="Available in an upcoming phase"
      >
        <i className={`${item.icon} fa-fw`}></i>
        <span className="flex-grow-1">{item.label}</span>
        <span className="badge bg-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>
          soon
        </span>
      </span>
    );
  }

  return (
    <Link href={item.href} className={`sidebar-link ${active ? "active" : ""}`}>
      <i className={`${item.icon} fa-fw`}></i>
      {item.label}
    </Link>
  );
}

function Section({ title, items }: { title: string; items: NavItem[] }) {
  return (
    <div className="mb-3">
      <p className="section-title">{title}</p>
      {items.map((i) => (
        <NavLink key={i.href} item={i} />
      ))}
    </div>
  );
}

function SidebarNav({ sections }: { sections: { title: string; items: NavItem[] }[] }) {
  return (
    <>
      {sections.map((s) => (
        <Section key={s.title} title={s.title} items={s.items} />
      ))}
    </>
  );
}

function SidebarContent({ sections }: { sections: { title: string; items: NavItem[] }[] }) {
  return (
    <>
      <div
        className="d-flex align-items-center flex-shrink-0 border-bottom"
        style={{ height: "3.5rem", padding: "0 1rem" }}
      >
        <Logo />
      </div>
      <nav className="flex-grow-1 overflow-auto p-2">
        <SidebarNav sections={sections} />
      </nav>
      <p className="border-top p-3 text-muted mb-0 flex-shrink-0" style={{ fontSize: "0.6875rem" }}>
        Lumina v0.1 — Phase 1 scaffold
      </p>
    </>
  );
}

function RoleBadge({ role, lmsRole }: { role: string; lmsRole: string | null }) {
  const label = role === "superAdmin" ? "Super Admin" : role === "admin" ? "Admin" : lmsRole ? lmsRole.charAt(0).toUpperCase() + lmsRole.slice(1) : null;
  if (!label) return null;
  const cls = role === "superAdmin" ? "bg-danger" : role === "admin" || lmsRole === "admin" ? "bg-primary" : lmsRole === "tutor" ? "bg-info text-dark" : "bg-success";
  return <span className={`badge ${cls} ms-2`} style={{ fontSize: "0.625rem" }}>{label}</span>;
}

export function AppShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: string; lmsRole: string | null };
  children: React.ReactNode;
}) {
  const [showSidebar, setShowSidebar] = useState(false);
  const sections = useMemo(() => getNavSections(user.role, user.lmsRole), [user.role, user.lmsRole]);

  useEffect(() => {
    if (!showSidebar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSidebar(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [showSidebar]);

  return (
    <div className="d-flex min-vh-100">
      <aside className="sidebar d-none d-md-flex flex-column flex-shrink-0 position-sticky top-0 vh-100">
        <SidebarContent sections={sections} />
      </aside>

      {showSidebar && (
        <>
          <div className="drawer-backdrop" onClick={() => setShowSidebar(false)} />
          <aside
            className="sidebar drawer d-flex flex-column"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setShowSidebar(false);
            }}
          >
            <div
              className="d-flex align-items-center justify-content-between flex-shrink-0 border-bottom"
              style={{ height: "3.5rem", padding: "0 0.5rem 0 1rem" }}
            >
              <Logo />
              <button
                type="button"
                className="btn btn-link text-body p-2 border-0"
                aria-label="Close menu"
                onClick={() => setShowSidebar(false)}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <nav className="flex-grow-1 overflow-auto p-2">
              <SidebarNav sections={sections} />
            </nav>
          </aside>
        </>
      )}

      <div className="d-flex flex-column flex-grow-1 min-w-0">
        <header
          className="glass-header sticky-top d-flex align-items-center gap-2 border-bottom"
          style={{ height: "3.5rem", padding: "0 0.75rem", zIndex: 10 }}
        >
          <button
            type="button"
            className="btn btn-link text-body text-decoration-none p-2 border-0 d-md-none"
            aria-label="Open menu"
            onClick={() => setShowSidebar(true)}
          >
            <i className="fa-solid fa-bars" style={{ fontSize: "1.25rem" }}></i>
          </button>
          <div className="d-md-none">
            <Logo />
          </div>
          <div className="ms-auto d-flex align-items-center gap-1 gap-sm-2">
            <RoleBadge role={user.role} lmsRole={user.lmsRole} />
            <Link href="/sources/new" className="btn btn-primary btn-sm d-md-none">
              <i className="fa-solid fa-circle-plus"></i>
              <span className="d-none d-sm-inline ms-1">Add</span>
            </Link>
            <ThemeToggle />
            <UserMenu name={user.name} email={user.email} role={user.role} lmsRole={user.lmsRole} />
          </div>
        </header>
        <main
          className="container-fluid flex-grow-1 px-3 px-md-4 py-3 py-md-4"
          style={{ maxWidth: "80rem" }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
