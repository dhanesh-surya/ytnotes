import Link from "next/link";
import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { AiUsageEvent } from "@/lib/db/models/ai-usage-event";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { requireUser } from "@/lib/auth/server";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

function QuickAction({
  href,
  icon,
  label,
  soon,
}: {
  href: string;
  icon: string;
  label: string;
  soon?: boolean;
}) {
  return (
    <div className="quick-action">
      <span className="quick-action-icon">
        <i className={icon}></i>
      </span>
      {soon ? (
        <span className="fw-medium text-muted">{label}</span>
      ) : (
        <Link href={href} className="fw-medium text-decoration-none">
          {label}
        </Link>
      )}
      {soon && (
        <span className="badge bg-outline-secondary text-uppercase ms-auto" style={{ fontSize: "0.625rem" }}>
          soon
        </span>
      )}
    </div>
  );
}

async function loadData(userId: string) {
  await connectMongo();
  const [sourceCount, readyCount, transcriptAgg, docAgg, aiCallCount, recent] = await Promise.all([
    Source.countDocuments({ userId }),
    Source.countDocuments({ userId, status: "ready" }),
    TranscriptChunk.aggregate<{ total: number }>([
      { $match: { userId } },
      { $group: { _id: null, total: { $sum: { $strLenCP: "$text" } } } },
    ]),
    DocumentChunk.aggregate<{ total: number }>([
      { $match: { userId } },
      { $group: { _id: null, total: { $sum: { $strLenCP: "$text" } } } },
    ]),
    AiUsageEvent.countDocuments({ userId }),
    Source.find({ userId }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  return {
    sourceCount,
    readyCount,
    totalChars: (transcriptAgg[0]?.total ?? 0) + (docAgg[0]?.total ?? 0),
    aiCallCount,
    recent: recent.map((s) => ({
      id: String(s._id),
      title: s.title,
      status: s.status,
      type: s.type,
      createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : String(s.createdAt),
    })),
  };
}

export default async function DashboardPage() {
  const user = await requireUser();
  let stats;
  try {
    stats = await loadData(user.id);
  } catch {
    stats = null;
  }

  if (!stats) {
    return (
      <div className="card mx-auto" style={{ maxWidth: "28rem" }}>
        <div className="card-body">
          <h5 className="card-title fw-semibold">Database not reachable</h5>
          <p className="card-text text-muted">
            Set MONGODB_URI in your .env file (see .env.example) and restart `npm run dev`.
          </p>
        </div>
      </div>
    );
  }

  const greeting = new Date().getHours() < 12 ? "Good morning" : "Welcome back";

  return (
    <div className="content-section">
      <div className="page-header">
        <h1>
          {greeting}, {user.name.split(" ")[0]}
        </h1>
        <p className="text-muted mb-0">
          Consume → Understand → Practice → Revise → Master.
        </p>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-lg-3">
          <QuickAction href="/sources/new?tab=video" icon="fa-brands fa-youtube" label="Add YouTube" />
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <QuickAction href="/sources/new?tab=file" icon="fa-regular fa-file" label="Upload document" />
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <QuickAction href="/courses" icon="fa-solid fa-layer-group" label="Create course" />
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <QuickAction href="/analytics" icon="fa-solid fa-chart-column" label="View progress" />
        </div>
      </div>

      <div className="row g-3 mb-4">
        {stats.sourceCount === 0 ? (
          <div className="col-12">
            <div className="card">
              <div className="card-body">
                <h5 className="card-title fw-semibold">Nothing imported yet</h5>
                <p className="card-text text-muted">
                  Paste a YouTube URL and Lumina turns it into a transcript, timed chunks, an AI summary
                  and extracted concepts.
                </p>
                <Link href="/sources/new" className="btn btn-primary">
                  <i className="fa-solid fa-circle-plus me-2"></i>
                  Import your first source
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="col-12 col-sm-6 col-lg-3">
            <div className="stat-card">
              <div className="text-muted mb-1" style={{ fontSize: "0.875rem" }}>Sources</div>
              <div className="text-muted" style={{ fontSize: "0.75rem" }}>{stats.readyCount} ready for study</div>
              <div className="fw-semibold mt-2" style={{ fontSize: "1.875rem" }}>{stats.sourceCount}</div>
            </div>
          </div>
        )}
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="stat-card">
            <div className="text-muted mb-1" style={{ fontSize: "0.875rem" }}>Transcript</div>
            <div className="text-muted" style={{ fontSize: "0.75rem" }}>words processed</div>
            <div className="fw-semibold mt-2" style={{ fontSize: "1.875rem" }}>
              {Math.round(stats.totalChars / 6).toLocaleString()}
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="stat-card">
            <div className="text-muted mb-1" style={{ fontSize: "0.875rem" }}>AI calls</div>
            <div className="text-muted" style={{ fontSize: "0.75rem" }}>token usage is metered</div>
            <div className="fw-semibold mt-2" style={{ fontSize: "1.875rem" }}>{stats.aiCallCount}</div>
          </div>
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <div className="stat-card">
            <div className="text-muted mb-1" style={{ fontSize: "0.875rem" }}>Study streak</div>
            <div className="text-muted" style={{ fontSize: "0.75rem" }}>Phase 6 unlocks streak logic</div>
            <div className="fw-semibold mt-2 text-muted" style={{ fontSize: "1.875rem" }}>—</div>
          </div>
        </div>
      </div>

      {stats.recent.length > 0 && (
        <div className="card mb-4">
          <div className="card-body">
            <h5 className="card-title fw-semibold d-flex align-items-center gap-2">
              <i className="fa-brands fa-youtube"></i> Recent sources
            </h5>
            <p className="card-text text-muted">
              Videos, PDFs, DOCX and TXT — pick up where you left off.
            </p>
            <div>
              {stats.recent.map((s) => (
                <Link
                  key={s.id}
                  href={`/sources/${s.id}`}
                  className="source-item text-decoration-none"
                >
                  <span className="d-flex align-items-center gap-2 fw-medium">
                    {s.type === "youtube" ? (
                      <i className="fa-brands fa-youtube text-muted"></i>
                    ) : (
                      <i className="fa-regular fa-file text-muted"></i>
                    )}
                    <span className="text-truncate">{s.title}</span>
                  </span>
                  <span className="d-flex align-items-center gap-2">
                    <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>
                      {s.type}
                    </span>
                    <StatusBadge status={s.status as "queued" | "processing" | "ready" | "failed"} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="row g-3">
        <div className="col-12 col-sm-6">
          <div className="stat-card">
            <h6 className="fw-semibold mb-1">Study plan</h6>
            <p className="text-muted mb-3" style={{ fontSize: "0.875rem" }}>
              Goal → deadline → day-by-day schedule. Phase 3.
            </p>
            <button className="btn btn-outline-custom btn-sm" disabled>
              <i className="fa-solid fa-file-circle-plus me-1"></i> Create plan
            </button>
          </div>
        </div>
        <div className="col-12 col-sm-6">
          <div className="stat-card">
            <h6 className="fw-semibold mb-1">Research mode</h6>
            <p className="text-muted mb-3" style={{ fontSize: "0.875rem" }}>
              Cross-document Q&amp;A with citations across several sources.
            </p>
            <Link href="/research" className="btn btn-outline-custom btn-sm">
              <i className="fa-solid fa-brain me-1"></i> New project
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
