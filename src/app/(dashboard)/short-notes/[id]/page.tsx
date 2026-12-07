import { notFound } from "next/navigation";
import { connectMongo } from "@/lib/db";
import { ShortNote } from "@/lib/db/models/short-note";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { objectId } from "@/lib/api";
import { ShortNoteViewer } from "@/features/short-notes/short-note-viewer";
import type { ApiShortNote } from "@/lib/dto";

export const dynamic = "force-dynamic";

export default async function ShortNoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  await connectMongo();
  let oid: string;
  try {
    oid = objectId(id);
  } catch {
    notFound();
  }

  const doc = await ShortNote.findOne({ _id: oid, userId: user.id }).lean();
  if (!doc) notFound();

  const source = await Source.findOne({ _id: doc.sourceId }).select("title type").lean();

  const note: ApiShortNote = {
    id: String(doc._id),
    userId: doc.userId,
    sourceId: String(doc.sourceId),
    title: doc.title,
    overview: doc.overview,
    language: doc.language === "hi" ? "hi" : "en",
    topics: (doc.topics ?? []).map((t) => ({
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
    coveredChunks: doc.coveredChunks ?? 0,
    totalChunks: doc.totalChunks ?? 0,
    hasMore: Boolean(doc.hasMore),
    provider: doc.provider,
    model: doc.model,
    generatedAt: doc.generatedAt instanceof Date ? doc.generatedAt.toISOString() : String(doc.generatedAt),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
    sourceTitle: source?.title,
    sourceType: source?.type,
  };

  return <ShortNoteViewer initialNote={note} />;
}
