import { TutorWorkspace } from "@/features/tutor/tutor-workspace";

export const dynamic = "force-dynamic";

export default async function TutorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const initialSourceId = typeof sp.sourceId === "string" ? sp.sourceId : undefined;
  const initialSessionId = typeof sp.session === "string" ? sp.session : undefined;

  return (
    <TutorWorkspace
      initialSourceId={initialSourceId}
      initialSessionId={initialSessionId}
    />
  );
}
