import { SourceImportForm } from "@/features/sources/import-form";

export const dynamic = "force-dynamic";

export default async function NewSourcePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <SourceImportForm initialTab={tab === "file" ? "file" : "video"} />;
}
