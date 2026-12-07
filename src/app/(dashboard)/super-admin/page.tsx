import { connectMongo, getMongoDb } from "@/lib/db";
import { requireUser } from "@/lib/auth/server";
import { Institution } from "@/lib/db/models/lms/institution";
import { Membership } from "@/lib/db/models/lms/membership";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

interface RawUser {
  _id: { toString(): string };
  name?: string;
  email?: string;
  role?: string;
  createdAt?: Date;
}

interface MembershipDoc {
  _id: { toString(): string };
  userId: string;
  institutionId: { _id: { toString(): string }; name?: string } | { toString(): string };
  role: string;
  status: string;
  createdAt: Date;
}

export default async function SuperAdminPage() {
  const user = await requireUser();
  if (user.role !== "superAdmin") redirect("/dashboard");

  await connectMongo();
  const db = await getMongoDb();

  const [instCount, membershipCount, institutions, memberships, rawUsers] = await Promise.all([
    Institution.countDocuments(),
    Membership.countDocuments(),
    Institution.find().sort({ createdAt: -1 }).lean({ virtuals: false }),
    Membership.find().sort({ createdAt: -1 }).populate("institutionId").lean({ virtuals: false }) as unknown as MembershipDoc[],
    db.collection("user").find().sort({ createdAt: -1 }).toArray() as unknown as RawUser[],
  ]);

  const userCount = rawUsers.length;
  const roleCounts: Record<string, number> = {};
  for (const u of rawUsers) {
    const r = u.role || "user";
    roleCounts[r] = (roleCounts[r] || 0) + 1;
  }

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1><i className="fa-solid fa-shield-halved me-2"></i>Super Admin</h1>
        <p className="text-muted mb-0">Platform-wide overview and management.</p>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card h-100">
            <div className="card-body">
              <p className="text-muted mb-1" style={{ fontSize: "0.75rem" }}>Total Users</p>
              <h3 className="mb-0 fw-bold">{userCount}</h3>
              <div className="d-flex flex-wrap gap-1 mt-2">
                {Object.entries(roleCounts).map(([role, count]) => (
                  <span key={role} className="badge bg-outline-secondary" style={{ fontSize: "0.625rem" }}>
                    {role}: {count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card h-100">
            <div className="card-body">
              <p className="text-muted mb-1" style={{ fontSize: "0.75rem" }}>Institutions</p>
              <h3 className="mb-0 fw-bold">{instCount}</h3>
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card h-100">
            <div className="card-body">
              <p className="text-muted mb-1" style={{ fontSize: "0.75rem" }}>Memberships</p>
              <h3 className="mb-0 fw-bold">{membershipCount}</h3>
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="card h-100">
            <div className="card-body">
              <p className="text-muted mb-1" style={{ fontSize: "0.75rem" }}>Active Memberships</p>
              <h3 className="mb-0 fw-bold">{memberships.filter((m) => m.status === "active").length}</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="card">
            <div className="card-body">
              <h6 className="fw-semibold mb-3"><i className="fa-solid fa-users me-2"></i>All Users</h6>
              <div className="table-responsive">
                <table className="table table-sm mb-0" style={{ fontSize: "0.8125rem" }}>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rawUsers.map((u: RawUser) => (
                      <tr key={String(u._id)}>
                        <td>{u.name || "—"}</td>
                        <td className="text-muted">{u.email}</td>
                        <td>
                          <span className={`badge ${
                            u.role === "superAdmin" ? "bg-danger" :
                            u.role === "admin" ? "bg-primary" :
                            "bg-secondary"
                          }`} style={{ fontSize: "0.625rem" }}>
                            {u.role || "user"}
                          </span>
                        </td>
                        <td className="text-muted">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card">
            <div className="card-body">
              <h6 className="fw-semibold mb-3"><i className="fa-solid fa-building me-2"></i>Institutions</h6>
              {institutions.length === 0 ? (
                <p className="text-muted" style={{ fontSize: "0.8125rem" }}>No institutions yet.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm mb-0" style={{ fontSize: "0.8125rem" }}>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Members</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {institutions.map((inst: { _id: { toString(): string }; name: string; createdAt: Date }) => {
                        const count = memberships.filter(
                          (mem) => {
                            const memId = mem.institutionId && typeof mem.institutionId === "object" && "_id" in mem.institutionId
                              ? String(mem.institutionId._id)
                              : String(mem.institutionId);
                            return memId === String(inst._id);
                          }
                        ).length;
                        return (
                          <tr key={String(inst._id)}>
                            <td className="fw-medium">{inst.name}</td>
                            <td>{count}</td>
                            <td className="text-muted">{new Date(inst.createdAt).toLocaleDateString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-body">
              <h6 className="fw-semibold mb-3"><i className="fa-solid fa-sitemap me-2"></i>Memberships</h6>
              {memberships.length === 0 ? (
                <p className="text-muted" style={{ fontSize: "0.8125rem" }}>No memberships yet.</p>
              ) : (
                <div className="table-responsive" style={{ maxHeight: "20rem", overflow: "auto" }}>
                  <table className="table table-sm mb-0" style={{ fontSize: "0.8125rem" }}>
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Institution</th>
                        <th>Role</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {memberships.map((m: MembershipDoc) => {
                        const instName = m.institutionId && typeof m.institutionId === "object" && "name" in m.institutionId
                          ? (m.institutionId as { name?: string }).name || "—"
                          : "—";
                        return (
                          <tr key={String(m._id)}>
                            <td className="text-muted" style={{ fontSize: "0.75rem" }}>{m.userId}</td>
                            <td>{instName}</td>
                            <td>
                              <span className={`badge ${
                                m.role === "admin" ? "bg-primary" :
                                m.role === "tutor" ? "bg-info text-dark" :
                                "bg-success"
                              }`} style={{ fontSize: "0.625rem" }}>{m.role}</span>
                            </td>
                            <td>
                              <span className={`badge ${m.status === "active" ? "bg-success" : "bg-secondary"}`} style={{ fontSize: "0.625rem" }}>{m.status}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
