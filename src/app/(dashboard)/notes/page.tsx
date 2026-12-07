import { connectMongo } from "@/lib/db";
import { Note } from "@/lib/db/models/note";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { SourceGenerator } from "@/features/generate/source-generator";
import { NotesBrowser, type NoteListItem } from "@/features/notes/notes-browser";

export const dynamic = "force-dynamic";

export default async function NotesPage() {
  const user = await requireUser();

  let notes: NoteListItem[] = [];

  try {
    await connectMongo();
    const raw = await Note.find({ userId: user.id }).sort({ createdAt: -1 }).limit(50).lean();

    const sourceIds = [...new Set(raw.map((n) => String(n.sourceId)))];
    const sources = await Source.find({ _id: { $in: sourceIds } })
      .select("title type")
      .lean();
    const sourceMap = new Map(sources.map((s) => [String(s._id), { title: s.title, type: s.type }]));

    notes = raw.map((n) => {
      const src = sourceMap.get(String(n.sourceId));
      const sections = n.sections ?? [];
      const keyPointCount = sections.reduce((sum, s) => sum + (s.keyPoints?.length ?? 0), 0);
      return {
        id: String(n._id),
        sourceId: String(n.sourceId),
        title: n.title,
        style: n.style,
        sectionCount: sections.length,
        keyPointCount,
        previewText: sections[0]?.content ?? "",
        createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : String(n.createdAt),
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
          <h1>Notes</h1>
          <p className="text-muted mb-0">
            Generate structured, outline, or flashcard-friendly study notes from your sources.
          </p>
        </div>
      </div>

      <SourceGenerator module="notes" />

      <NotesBrowser initialNotes={notes} />
    </div>
  );
}
