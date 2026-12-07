import { ResearchWorkspace } from "@/features/research/research-workspace";

export const dynamic = "force-dynamic";

export default async function ResearchDetailPage(ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return <ResearchWorkspace projectId={id} />;
}
