import { notFound } from "next/navigation";
import { connectMongo } from "@/lib/db";
import { Note } from "@/lib/db/models/note";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { NoteViewer } from "@/features/notes/note-viewer";
import type { NoteSectionDto } from "@/lib/dto";

export const dynamic = "force-dynamic";

export default async function NoteDetailPage(ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await ctx.params;

  await connectMongo();
  const note = await Note.findOne({ _id: id, userId: user.id }).lean({ virtuals: false });
  if (!note) notFound();

  const source = await Source.findOne({ _id: note.sourceId }).select("title type").lean();

  const sections: NoteSectionDto[] = (note.sections ?? []).map((s) => ({
    heading: s.heading,
    content: s.content,
    keyPoints: s.keyPoints ?? [],
  }));

  return (
    <NoteViewer
      title={note.title}
      style={note.style}
      sourceId={String(note.sourceId)}
      sourceTitle={source?.title}
      generatedAt={
        note.generatedAt instanceof Date ? note.generatedAt.toISOString() : String(note.generatedAt)
      }
      sections={sections}
    />
  );
}
