import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminConsole } from "@/src/components/admin/admin-console";

async function Creator({ params }: Pick<PageProps<"/admin/creators/[id]">, "params">) {
  const { id } = await params;
  const creatorId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(creatorId) || creatorId <= 0) notFound();
  return <AdminConsole section="Creators" creatorId={creatorId} />;
}

export default function Page({ params }: PageProps<"/admin/creators/[id]">) {
  return (
    <Suspense fallback={<p className="p-5 text-sm text-neutral-500" role="status">Loading creator workspace…</p>}>
      <Creator params={params} />
    </Suspense>
  );
}
