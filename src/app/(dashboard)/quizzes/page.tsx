import Link from "next/link";
import { connectMongo } from "@/lib/db";
import { Quiz } from "@/lib/db/models/quiz";
import { requireUser } from "@/lib/auth/server";
import { SourceGenerator } from "@/features/generate/source-generator";

export const dynamic = "force-dynamic";

export default async function QuizzesPage() {
  const user = await requireUser();

  let quizzes: {
    id: string;
    title: string;
    description: string;
    questionCount: number;
    scorePct: number | null;
    createdAt: string;
  }[] = [];

  try {
    await connectMongo();
    const raw = await Quiz.find({ userId: user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("title description questions score createdAt")
      .lean();

    quizzes = raw.map((q) => ({
      id: String(q._id),
      title: q.title,
      description: q.description,
      questionCount: q.questions?.length ?? 0,
      scorePct: q.score ? q.score.percentage : null,
      createdAt: q.createdAt instanceof Date ? q.createdAt.toISOString() : String(q.createdAt),
    }));
  } catch {
    // DB not connected yet
  }

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1>Quizzes</h1>
        <p className="text-muted mb-0">
          AI-generated quizzes from your sources — take them and get scored instantly.
        </p>
      </div>

      <SourceGenerator module="quizzes" />

      {quizzes.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <h5 className="card-title fw-semibold">No quizzes yet</h5>
            <p className="card-text text-muted">
              Pick a processed source above and generate a scored quiz in one click.
            </p>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {quizzes.map((quiz) => (
            <div className="col-12 col-sm-6 col-lg-4" key={quiz.id}>
              <Link href={`/quizzes/${quiz.id}`} className="text-decoration-none">
                <div className="card h-100" style={{ transition: "opacity 0.15s" }}>
                  <div className="card-body">
                    <h6 className="card-title fw-semibold text-truncate-2">{quiz.title}</h6>
                    <p className="card-text text-muted text-truncate-2" style={{ fontSize: "0.875rem" }}>
                      {quiz.description}
                    </p>
                    <div className="d-flex align-items-center gap-2 mt-2">
                      <span className="badge bg-outline-secondary" style={{ fontSize: "0.625rem" }}>
                        {quiz.questionCount} questions
                      </span>
                      {quiz.scorePct !== null && (
                        <span className={`badge ${quiz.scorePct >= 70 ? "bg-success" : "bg-secondary"}`} style={{ fontSize: "0.625rem" }}>
                          {quiz.scorePct}%
                        </span>
                      )}
                    </div>
                    <div className="text-muted mt-2" style={{ fontSize: "0.75rem" }}>
                      {new Date(quiz.createdAt).toLocaleDateString()}
                    </div>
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
