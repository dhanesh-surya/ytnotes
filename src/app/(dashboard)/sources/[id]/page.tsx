import { notFound } from "next/navigation";
import { connectMongo } from "@/lib/db";
import { Source } from "@/lib/db/models/source";
import { requireUser } from "@/lib/auth/server";
import { objectId } from "@/lib/api";
import { SourceWorkspace } from "@/features/sources/workspace";

export const dynamic = "force-dynamic";

export default async function SourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  try {
    await connectMongo();
  } catch {
    notFound();
  }
  const source = await Source.findOne({ _id: objectId(id), userId: user.id }).lean();
  if (!source) notFound();
  return <SourceWorkspace sourceId={String(source._id)} />;
}
