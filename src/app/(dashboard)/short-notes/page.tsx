import { connectMongo } from "@/lib/db";
import { ShortNote } from "@/lib/db/models/short-note";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { ShortNotesBrowser } from "@/features/short-notes/short-notes-browser";
import type { ApiShortNote } from "@/lib/dto";

export const dynamic = "force-dynamic";

export default async function ShortNotesPage({
  searchParams,
}: {
  searchParams: Promise<{ pendingSourceId?: string; lang?: string }>;
}) {
  const user = await requireUser();
  const { pendingSourceId, lang } = await searchParams;

  let items: ApiShortNote[] = [];

  try {
    await connectMongo();
    const raw = await ShortNote.find({ userId: user.id }).sort({ createdAt: -1 }).limit(50).lean();

    const sourceIds = [...new Set(raw.map((n) => String(n.sourceId)))];
    const sources = await Source.find({ _id: { $in: sourceIds } })
      .select("title type")
      .lean();
    const sourceMap = new Map(sources.map((s) => [String(s._id), { title: s.title, type: s.type }]));

    items = raw.map((n) => {
      const src = sourceMap.get(String(n.sourceId));
      return {
        id: String(n._id),
        userId: n.userId,
        sourceId: String(n.sourceId),
        title: n.title,
        overview: n.overview,
        language: n.language === "hi" ? "hi" : "en",
        topics: (n.topics ?? []).map((t) => ({
          title: t.title,
          summary: t.summary,
          subtopics: t.subtopics ?? [],
          keyPoints: t.keyPoints ?? [],
          sourceRef: t.sourceRef,
          questions: (t.questions ?? []).map((q) => ({
            question: q.question,
            options: q.options ?? [],
            correctAnswer: q.correctAnswer,
            explanation: q.explanation ?? "",
          })),
        })),
        coveredChunks: n.coveredChunks ?? 0,
        totalChunks: n.totalChunks ?? 0,
        hasMore: Boolean(n.hasMore),
        provider: n.provider,
        model: n.model,
        generatedAt: n.generatedAt instanceof Date ? n.generatedAt.toISOString() : String(n.generatedAt),
        createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : String(n.createdAt),
        sourceTitle: src?.title,
        sourceType: src?.type,
      };
    });
  } catch {
    // DB not connected yet
  }

  return (
    <ShortNotesBrowser
      initialNotes={items}
      pendingSourceId={pendingSourceId}
      pendingLanguage={lang === "hi" ? "hi" : "en"}
    />
  );
}
