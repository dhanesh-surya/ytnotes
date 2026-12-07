import Link from "next/link";
import { connectMongo } from "@/lib/db";
import { Course } from "@/lib/db/models/course";
import { Source } from "@/lib/db/models/source";
import { LessonBookmark } from "@/lib/db/models/lesson-bookmark";
import { requireUser } from "@/lib/auth/server";
import { LessonList } from "@/features/courses/lesson-list";
import { InlineText } from "@/components/ai-text";
import { notFound } from "next/navigation";
import type { CourseLessonDto } from "@/lib/dto";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage(ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await ctx.params;

  await connectMongo();
  const course = await Course.findOne({ _id: id, userId: user.id }).lean({ virtuals: false });
  if (!course) notFound();

  const [source, bookmarks] = await Promise.all([
    Source.findOne({ _id: course.sourceId }).select("title type").lean(),
    LessonBookmark.find({ userId: user.id, courseId: course._id }).lean(),
  ]);

  const bookmarkMap: Record<number, string> = {};
  for (const b of bookmarks) bookmarkMap[b.lessonIndex] = String(b._id);

  const lessons: CourseLessonDto[] = (course.lessons ?? []).map((l) => ({
    title: l.title,
    summary: l.summary,
    objectives: l.objectives ?? [],
    sourceRef: l.sourceRef,
    content: l.content
      ? {
          introduction: l.content.introduction ?? "",
          sections: (l.content.sections ?? []).map((s) => ({ heading: s.heading, body: s.body })),
          keyTakeaways: l.content.keyTakeaways ?? [],
          questions: (l.content.questions ?? []).map((q) => ({
            question: q.question,
            options: q.options ?? [],
            correctAnswer: q.correctAnswer,
            explanation: q.explanation ?? "",
          })),
          format: ((l.content.format ?? "paragraph") as "points" | "paragraph" | "mcq"),
          wordLimit: l.content.wordLimit ?? 400,
          provider: l.content.provider ?? "",
          language: l.content.language ?? "en",
          generatedAt:
            l.content.generatedAt instanceof Date
              ? l.content.generatedAt.toISOString()
              : String(l.content.generatedAt ?? ""),
        }
      : null,
  }));

  return (
    <div className="content-section">
      <div className="mb-3">
        <Link href="/courses" className="btn btn-link btn-sm text-decoration-none p-0">
          <i className="fa-solid fa-arrow-left me-1"></i> Back
        </Link>
      </div>

      <div className="mb-4">
        <h1 className="fw-semibold">{course.title}</h1>
        <p className="text-muted mt-1">
          <InlineText text={course.description} />
        </p>
        <div className="d-flex align-items-center gap-3 text-muted mt-2 flex-wrap" style={{ fontSize: "0.875rem" }}>
          <span>
            <i className="fa-solid fa-layer-group me-1"></i>
            {source?.title ?? "Unknown source"}
          </span>
          <span className="badge bg-outline-secondary text-uppercase" style={{ fontSize: "0.625rem" }}>
            {course.difficulty}
          </span>
          <span>
            <i className="fa-solid fa-book me-1"></i>
            {lessons.length} lessons
          </span>
          <span>~{course.estimatedMinutes} min</span>
        </div>
        <p className="text-muted mt-3 mb-0" style={{ fontSize: "0.8125rem" }}>
          <i className="fa-solid fa-arrow-pointer me-1"></i>
          Tap a lesson title to generate its complete detailed content. Use the bookmark icon to save
          lessons for quick revision.
        </p>
      </div>

      <LessonList
        courseId={String(course._id)}
        courseTitle={course.title}
        lessons={lessons}
        initialBookmarks={bookmarkMap}
      />
    </div>
  );
}
