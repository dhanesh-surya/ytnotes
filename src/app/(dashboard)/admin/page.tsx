import Link from "next/link";
import { connectMongo } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import { getLmsMemberships } from "@/lib/lms/context";
import { Institution } from "@/lib/db/models/lms/institution";
import { Department } from "@/lib/db/models/lms/department";
import { Program } from "@/lib/db/models/lms/program";
import { Subject } from "@/lib/db/models/lms/subject";
import { TutorProfile } from "@/lib/db/models/lms/tutor-profile";
import { StudentProfile } from "@/lib/db/models/lms/student-profile";
import { InstitutionSetup } from "@/features/lms/institution-setup";

export const dynamic = "force-dynamic";

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="text-decoration-none">
      <div className="stat-card h-100">
        <div className="text-muted" style={{ fontSize: "0.875rem" }}>{label}</div>
        <div className="fw-semibold mt-2" style={{ fontSize: "1.875rem" }}>{value}</div>
      </div>
    </Link>
  );
}

export default async function AdminDashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  let memberships: Awaited<ReturnType<typeof getLmsMemberships>> = [];
  try {
    memberships = await getLmsMemberships(user.id);
  } catch {
    memberships = [];
  }

  if (memberships.length === 0) {
    return (
      <div className="content-section">
        <div className="page-header mb-4">
          <h1><i className="fa-solid fa-building me-2"></i>Administration</h1>
          <p className="text-muted mb-0">Set up your institution to manage programs, faculty and students.</p>
        </div>
        <InstitutionSetup />
      </div>
    );
  }

  const adminMembership = memberships.find((m) => m.role === "admin");
  if (!adminMembership) {
    return (
      <div className="card">
        <div className="card-body">
          <h5 className="card-title fw-semibold">No administrator access</h5>
          <p className="card-text text-muted">
            You are signed in to an institution as a {memberships[0]?.role}. The tutor and student
            workspaces are being built in later phases.
          </p>
        </div>
      </div>
    );
  }

  const institutionId = String(adminMembership.institutionId);
  let counts = { institution: "", departments: 0, programs: 0, subjects: 0, tutors: 0, students: 0 };
  try {
    await connectMongo();
    const [inst, departments, programs, subjects, tutors, students] = await Promise.all([
      Institution.findById(institutionId).lean(),
      Department.countDocuments({ institutionId }),
      Program.countDocuments({ institutionId }),
      Subject.countDocuments({ institutionId }),
      TutorProfile.countDocuments({ institutionId }),
      StudentProfile.countDocuments({ institutionId }),
    ]);
    counts = {
      institution: inst?.name ?? "Institution",
      departments,
      programs,
      subjects,
      tutors,
      students,
    };
  } catch {
    // DB not reachable
  }

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-building me-2"></i>{counts.institution}</h1>
        <p className="text-muted mb-0">Institution dashboard — your academic structure at a glance.</p>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-4"><Stat label="Students" value={counts.students} href="/admin/students" /></div>
        <div className="col-6 col-lg-4"><Stat label="Tutors" value={counts.tutors} href="/admin/tutors" /></div>
        <div className="col-6 col-lg-4"><Stat label="Programs" value={counts.programs} href="/admin/programs" /></div>
        <div className="col-6 col-lg-4"><Stat label="Departments" value={counts.departments} href="/admin/departments" /></div>
        <div className="col-6 col-lg-4"><Stat label="Subjects" value={counts.subjects} href="/admin/programs" /></div>
      </div>

      <div className="row g-3">
        <div className="col-12 col-sm-6 col-lg-3">
          <Link href="/admin/programs/new" className="btn btn-primary w-100"><i className="fa-solid fa-circle-plus me-1"></i> New program</Link>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <Link href="/admin/departments" className="btn btn-outline-custom w-100"><i className="fa-solid fa-sitemap me-1"></i> Departments</Link>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <Link href="/admin/tutors" className="btn btn-outline-custom w-100"><i className="fa-solid fa-id-badge me-1"></i> Tutors</Link>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <Link href="/admin/students" className="btn btn-outline-custom w-100"><i className="fa-solid fa-users me-1"></i> Students</Link>
        </div>
      </div>
    </div>
  );
}
