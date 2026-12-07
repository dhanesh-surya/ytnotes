import Link from "next/link";
import { connectMongo } from "@/lib/db";
import { ResearchProject } from "@/lib/db/models/research-project";
import { requireUser } from "@/lib/auth/server";
import { NewResearchForm } from "@/features/research/new-research-form";

export const dynamic = "force-dynamic";

export default async function ResearchPage() {
  const user = await requireUser();

  let projects: { id: string; title: string; sourceCount: number; findings: number; updatedAt: string }[] = [];
  try {
    await connectMongo();
    const raw = await ResearchProject.find({ userId: user.id }).sort({ updatedAt: -1 }).limit(50).lean();
    projects = raw.map((p) => ({
      id: String(p._id),
      title: p.title,
      sourceCount: p.sourceIds?.length ?? 0,
      findings: p.findings?.length ?? 0,
      updatedAt:
        p.updatedAt instanceof Date ? p.updatedAt.toISOString() : String(p.updatedAt ?? ""),
    }));
  } catch {
    // DB not connected yet
  }

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1>
          <i className="fa-solid fa-brain me-2"></i>Research
        </h1>
        <p className="text-muted mb-0">
          Cross-source workspaces that synthesize answers with citations.
        </p>
      </div>

      <NewResearchForm />

      {projects.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <h5 className="card-title fw-semibold">No research projects yet</h5>
            <p className="card-text text-muted">
              Create a workspace above to ask questions across several sources at once.
            </p>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {projects.map((p) => (
            <div className="col-12 col-sm-6 col-lg-4" key={p.id}>
              <Link href={`/research/${p.id}`} className="text-decoration-none">
                <div className="card h-100">
                  <div className="card-body">
                    <h6 className="card-title fw-semibold text-truncate-2">{p.title}</h6>
                    <p className="card-text text-muted" style={{ fontSize: "0.875rem" }}>
                      {p.sourceCount} sources · {p.findings} findings
                    </p>
                    <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                      {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : ""}
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
