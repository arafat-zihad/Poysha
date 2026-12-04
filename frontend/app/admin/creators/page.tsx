import { Suspense } from "react";
import { AdminConsole } from "@/src/components/admin/admin-console";

export default function Page() {
  return (
    <Suspense fallback={<p className="p-5 text-sm text-neutral-500" role="status">Loading creators…</p>}>
      <AdminConsole section="Creators" />
    </Suspense>
  );
}
