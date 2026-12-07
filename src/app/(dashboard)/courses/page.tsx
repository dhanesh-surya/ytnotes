import { connectMongo } from "@/lib/db";
import { Course } from "@/lib/db/models/course";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { SourceGenerator } from "@/features/generate/source-generator";
import { CoursesBrowser, type CourseListItem } from "@/features/courses/courses-browser";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const user = await requireUser();

  let courses: CourseListItem[] = [];

  try {
    await connectMongo();
    const raw = await Course.find({ userId: user.id }).sort({ createdAt: -1 }).limit(50).lean();

    const sourceIds = [...new Set(raw.map((c) => String(c.sourceId)))];
    const sources = await Source.find({ _id: { $in: sourceIds } })
      .select("title type")
      .lean();
    const sourceMap = new Map(sources.map((s) => [String(s._id), { title: s.title, type: s.type }]));

    courses = raw.map((c) => {
      const src = sourceMap.get(String(c.sourceId));
      const lessons = c.lessons ?? [];
      const generatedLessonCount = lessons.filter(
        (l) => l.content && ((l.content.sections?.length ?? 0) > 0 || (l.content.questions?.length ?? 0) > 0)
      ).length;
      return {
        id: String(c._id),
        sourceId: String(c.sourceId),
        title: c.title,
        description: c.description,
        difficulty: c.difficulty,
        lessonCount: lessons.length,
        generatedLessonCount,
        estimatedMinutes: c.estimatedMinutes,
        createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : String(c.createdAt),
        sourceTitle: src?.title,
        sourceType: src?.type,
      };
    });
  } catch {
    // DB not connected yet
  }

  return (
    <div className="content-section">
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div className="page-header mb-0">
          <h1>Courses</h1>
          <p className="text-muted mb-0">
            Generate structured courses from your sources and track lesson progress.
          </p>
        </div>
      </div>

      <SourceGenerator module="courses" />

      <CoursesBrowser initialCourses={courses} />
    </div>
  );
}
