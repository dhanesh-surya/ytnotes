import Link from "next/link";
import { notFound } from "next/navigation";
import { connectMongo } from "@/lib/db";
import { Quiz } from "@/lib/db/models/quiz";
import { requireUser } from "@/lib/auth/server";
import { QuizRunner } from "@/features/quizzes/quiz-runner";
import { InlineText } from "@/components/ai-text";

export const dynamic = "force-dynamic";

interface QuizQuestionWithAnswer {
  question: string;
  type: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

interface QuizWithAnswers {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  description: string;
  questions: QuizQuestionWithAnswer[];
  score?: {
    correct: number;
    total: number;
    percentage: number;
    submittedAt: string;
  } | null;
  createdAt: string;
}

export default async function QuizDetailPage(ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await ctx.params;

  await connectMongo();
  const doc = await Quiz.findOne({ _id: id, userId: user.id }).lean({ virtuals: false });
  if (!doc) notFound();

  const quiz: QuizWithAnswers = {
    id: String(doc._id),
    userId: doc.userId,
    sourceId: String(doc.sourceId),
    title: doc.title,
    description: doc.description,
    questions: (doc.questions ?? []).map((q) => ({
      question: q.question,
      type: q.type,
      options: q.options ?? [],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    })),
    score: doc.score
      ? {
          correct: doc.score.correct ?? 0,
          total: doc.score.total ?? 0,
          percentage: doc.score.percentage ?? 0,
          submittedAt:
            doc.score.submittedAt instanceof Date
              ? doc.score.submittedAt.toISOString()
              : String(doc.score.submittedAt ?? ""),
        }
      : null,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/quizzes" className="btn btn-link btn-sm text-decoration-none p-0">
          <i className="fa-solid fa-arrow-left me-1"></i> Back
        </Link>
      </div>

      <div className="mb-4">
        <h1 className="fw-semibold d-flex align-items-center gap-2">
          <i className="fa-solid fa-list-check text-primary"></i> {quiz.title}
        </h1>
        <p className="text-muted mt-1"><InlineText text={quiz.description} /></p>
        {quiz.score && (
          <p className="text-muted mt-1" style={{ fontSize: "0.875rem" }}>
            Last score: {quiz.score.percentage}% ({quiz.score.correct}/{quiz.score.total})
          </p>
        )}
      </div>

      <QuizRunner quiz={quiz} />
    </div>
  );
}
