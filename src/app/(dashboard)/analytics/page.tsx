import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { TranscriptChunk } from "@/lib/db/models/transcript-chunk";
import { DocumentChunk } from "@/lib/db/models/document-chunk";
import { AiUsageEvent } from "@/lib/db/models/ai-usage-event";
import { Note } from "@/lib/db/models/note";
import { Course } from "@/lib/db/models/course";
import { Quiz } from "@/lib/db/models/quiz";
import { FlashcardDeck } from "@/lib/db/models/flashcard-deck";
import { SavedQuestion } from "@/lib/db/models/saved-question";
import { LessonBookmark } from "@/lib/db/models/lesson-bookmark";
import { TutorSession } from "@/lib/db/models/tutor-session";
import { ResearchProject } from "@/lib/db/models/research-project";
import { requireUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function loadData(userId: string) {
  await connectMongo();

  const since = new Date(Date.now() - 13 * DAY_MS);

  const [
    sourcesByType,
    sourcesByStatus,
    transcriptAgg,
    docAgg,
    aiByPurpose,
    aiTotals,
    notes,
    courses,
    quizzes,
    decks,
    saved,
    bookmarks,
    tutorSessions,
    researchProjects,
    aiDaily,
    sourceDaily,
  ] = await Promise.all([
    Source.aggregate<{ _id: string; count: number }>([
      { $match: { userId } },
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]),
    Source.aggregate<{ _id: string; count: number }>([
      { $match: { userId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    TranscriptChunk.aggregate<{ total: number }>([
      { $match: { userId } },
      { $group: { _id: null, total: { $sum: { $strLenCP: "$text" } } } },
    ]),
    DocumentChunk.aggregate<{ total: number }>([
      { $match: { userId } },
      { $group: { _id: null, total: { $sum: { $strLenCP: "$text" } } } },
    ]),
    AiUsageEvent.aggregate<{ _id: string; count: number; tokens: number }>([
      { $match: { userId } },
      {
        $group: {
          _id: "$purpose",
          count: { $sum: 1 },
          tokens: { $sum: { $add: ["$inputTokens", "$outputTokens"] } },
        },
      },
      { $sort: { count: -1 } },
    ]),
    AiUsageEvent.aggregate<
      { _id: null; calls: number; input: number; output: number; avgLatency: number; success: number }
    >([
      { $match: { userId } },
      {
        $group: {
          _id: null,
          calls: { $sum: 1 },
          input: { $sum: "$inputTokens" },
          output: { $sum: "$outputTokens" },
          avgLatency: { $avg: "$latencyMs" },
          success: { $sum: { $cond: ["$success", 1, 0] } },
        },
      },
    ]),
    Note.countDocuments({ userId }),
    Course.countDocuments({ userId }),
    Quiz.aggregate<{ _id: null; taken: number; avg: number }>([
      { $match: { userId, "score.percentage": { $type: "number" } } },
      { $group: { _id: null, taken: { $sum: 1 }, avg: { $avg: "$score.percentage" } } },
    ]),
    FlashcardDeck.countDocuments({ userId }),
    SavedQuestion.countDocuments({ userId }),
    LessonBookmark.countDocuments({ userId }),
    TutorSession.countDocuments({ userId }),
    ResearchProject.countDocuments({ userId }),
    AiUsageEvent.aggregate<{ _id: string; count: number }>([
      { $match: { userId, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
    ]),
    Source.aggregate<{ _id: string; count: number }>([
      { $match: { userId, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
    ]),
  ]);

  const bucketAgg = await Quiz.aggregate<{ _id: string; count: number }>([
    { $match: { userId, "score.percentage": { $type: "number" } } },
    {
      $bucket: {
        groupBy: "$score.percentage",
        boundaries: [0, 50, 70, 90, 101],
        default: "other",
        output: { count: { $sum: 1 } },
      },
    },
  ]);
  const bucketMap = new Map(bucketAgg.map((b) => [String(b._id), b.count]));
  const buckets = {
    low: bucketMap.get("0") ?? 0,
    mid: bucketMap.get("50") ?? 0,
    high: bucketMap.get("70") ?? 0,
    top: bucketMap.get("90") ?? 0,
  };

  const aiMap = new Map(aiDaily.map((d) => [d._id, d.count]));
  const srcMap = new Map(sourceDaily.map((d) => [d._id, d.count]));
  const activity = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.now() - (13 - i) * DAY_MS);
    const key = dayKey(date);
    return { key, label: date.toLocaleDateString(undefined, { month: "short", day: "numeric" }), ai: aiMap.get(key) ?? 0, sources: srcMap.get(key) ?? 0 };
  });

  const total = (arr: { count: number }[]) => arr.reduce((a, b) => a + b.count, 0);
  const quizzesTaken = quizzes[0]?.taken ?? 0;

  return {
    sourceTotal: total(sourcesByType),
    sourcesByType,
    sourcesByStatus,
    totalChars: (transcriptAgg[0]?.total ?? 0) + (docAgg[0]?.total ?? 0),
    ai: aiTotals[0] ?? { _id: null, calls: 0, input: 0, output: 0, avgLatency: 0, success: 0 },
    aiByPurpose,
    artifacts: { notes, courses, quizzes: quizzesTaken, decks, saved, bookmarks, tutorSessions, researchProjects },
    mastery: { taken: quizzesTaken, avg: quizzes[0]?.avg ?? 0, buckets },
    activity,
  };
}

function StatCard({ label, sub, value }: { label: string; sub: string; value: string | number }) {
  return (
    <div className="stat-card">
      <div className="text-muted mb-1" style={{ fontSize: "0.875rem" }}>{label}</div>
      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{sub}</div>
      <div className="fw-semibold mt-2" style={{ fontSize: "1.875rem" }}>{value}</div>
    </div>
  );
}

function BarRow({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.8125rem" }}>
      <span className="text-capitalize" style={{ width: "7.5rem", flexShrink: 0 }}>{label}</span>
      <div className="flex-grow-1 rounded" style={{ background: "rgb(var(--brand-rgb) / 0.08)", height: "0.5rem" }}>
        <div className="rounded" style={{ width: `${pct}%`, height: "100%", background: "var(--brand-600)" }}></div>
      </div>
      <span className="text-muted" style={{ width: "2.5rem", textAlign: "right", flexShrink: 0 }}>{value}</span>
    </div>
  );
}

export default async function AnalyticsPage() {
  const user = await requireUser();
  let data;
  try {
    data = await loadData(user.id);
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <div className="card mx-auto" style={{ maxWidth: "28rem" }}>
        <div className="card-body">
          <h5 className="card-title fw-semibold">Database not reachable</h5>
          <p className="card-text text-muted">Set MONGODB_URI in your .env file and restart the dev server.</p>
        </div>
      </div>
    );
  }

  const maxType = Math.max(1, ...data.sourcesByType.map((s) => s.count));
  const maxPurpose = Math.max(1, ...data.aiByPurpose.map((p) => p.count));
  const maxActivity = Math.max(1, ...data.activity.map((a) => Math.max(a.ai, a.sources)));
  const successRate = data.ai.calls > 0 ? Math.round((data.ai.success / data.ai.calls) * 100) : 0;
  const words = Math.round(data.totalChars / 6);

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1>
          <i className="fa-solid fa-chart-column me-2"></i>Analytics
        </h1>
        <p className="text-muted mb-0">Your learning progress, mastery and AI usage at a glance.</p>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-lg-3">
          <StatCard label="Sources" sub={`${data.sourcesByStatus.find((s) => s._id === "ready")?.count ?? 0} ready`} value={data.sourceTotal} />
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <StatCard label="Words processed" sub="across all sources" value={words.toLocaleString()} />
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <StatCard label="AI calls" sub={`${successRate}% success`} value={data.ai.calls} />
        </div>
        <div className="col-12 col-sm-6 col-lg-3">
          <StatCard label="Tokens used" sub={`${data.ai.input.toLocaleString()} in · ${data.ai.output.toLocaleString()} out`} value={(data.ai.input + data.ai.output).toLocaleString()} />
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="card-title fw-semibold">Sources by type</h6>
              {data.sourcesByType.length === 0 ? (
                <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>No sources yet.</p>
              ) : (
                data.sourcesByType.map((s) => <BarRow key={s._id} label={s._id} value={s.count} max={maxType} />)
              )}
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="card-title fw-semibold">AI usage by purpose</h6>
              {data.aiByPurpose.length === 0 ? (
                <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>No AI calls yet.</p>
              ) : (
                data.aiByPurpose.map((p) => <BarRow key={p._id} label={p._id.replace(/_/g, " ")} value={p.count} max={maxPurpose} />)
              )}
              <p className="text-muted mt-3 mb-0" style={{ fontSize: "0.75rem" }}>
                Avg latency {Math.round(data.ai.avgLatency)} ms · {successRate}% success rate
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <h6 className="card-title fw-semibold">Study material created</h6>
          <div className="row g-3">
            {[
              { label: "Notes", value: data.artifacts.notes, icon: "fa-regular fa-file" },
              { label: "Courses", value: data.artifacts.courses, icon: "fa-solid fa-layer-group" },
              { label: "Quizzes", value: data.artifacts.quizzes, icon: "fa-solid fa-list-check" },
              { label: "Flashcards", value: data.artifacts.decks, icon: "fa-solid fa-book" },
              { label: "Saved questions", value: data.artifacts.saved, icon: "fa-solid fa-circle-question" },
              { label: "Bookmarked lessons", value: data.artifacts.bookmarks, icon: "fa-regular fa-bookmark" },
              { label: "Tutor chats", value: data.artifacts.tutorSessions, icon: "fa-solid fa-message" },
              { label: "Research projects", value: data.artifacts.researchProjects, icon: "fa-solid fa-brain" },
            ].map((a) => (
              <div className="col-6 col-md-3" key={a.label}>
                <div className="d-flex align-items-center gap-2">
                  <i className={`bi ${a.icon} text-muted`}></i>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: "1.25rem" }}>{a.value}</div>
                    <div className="text-muted" style={{ fontSize: "0.75rem" }}>{a.label}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="card-title fw-semibold">Quiz mastery</h6>
              {data.mastery.taken === 0 ? (
                <p className="text-muted mb-0" style={{ fontSize: "0.875rem" }}>
                  No quizzes taken yet. Generate and complete a quiz to see mastery.
                </p>
              ) : (
                <>
                  <div className="d-flex align-items-baseline gap-2 mb-3">
                    <span className="fw-semibold" style={{ fontSize: "2rem" }}>{Math.round(data.mastery.avg)}%</span>
                    <span className="text-muted" style={{ fontSize: "0.875rem" }}>average over {data.mastery.taken} quiz{data.mastery.taken === 1 ? "" : "zes"}</span>
                  </div>
                  <BarRow label="90–100%" value={data.mastery.buckets.top} max={data.mastery.taken} />
                  <BarRow label="70–89%" value={data.mastery.buckets.high} max={data.mastery.taken} />
                  <BarRow label="50–69%" value={data.mastery.buckets.mid} max={data.mastery.taken} />
                  <BarRow label="Below 50%" value={data.mastery.buckets.low} max={data.mastery.taken} />
                </>
              )}
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="card-title fw-semibold">Activity — last 14 days</h6>
              <div className="d-flex align-items-end gap-1" style={{ height: "8rem" }}>
                {data.activity.map((a) => (
                  <div key={a.key} className="flex-grow-1 d-flex flex-column align-items-center justify-content-end h-100" title={`${a.label}: ${a.ai} AI calls, ${a.sources} sources`}>
                    <div className="d-flex align-items-end gap-1" style={{ height: "100%", width: "100%", justifyContent: "center" }}>
                      <div style={{ width: "40%", height: `${(a.ai / maxActivity) * 100}%`, minHeight: a.ai ? "2px" : 0, background: "var(--brand-600)", borderRadius: "2px" }}></div>
                      <div style={{ width: "40%", height: `${(a.sources / maxActivity) * 100}%`, minHeight: a.sources ? "2px" : 0, background: "rgb(var(--brand-rgb) / 0.3)", borderRadius: "2px" }}></div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="d-flex gap-3 mt-2" style={{ fontSize: "0.75rem" }}>
                <span className="text-muted"><span className="d-inline-block me-1" style={{ width: "0.6rem", height: "0.6rem", background: "var(--brand-600)", borderRadius: "2px" }}></span>AI calls</span>
                <span className="text-muted"><span className="d-inline-block me-1" style={{ width: "0.6rem", height: "0.6rem", background: "rgb(var(--brand-rgb) / 0.3)", borderRadius: "2px" }}></span>Sources</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
