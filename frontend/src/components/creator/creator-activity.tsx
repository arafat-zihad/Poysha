import { Card } from "@/components/ui/card";
import type { PublicCreatorProfile } from "@/src/lib/api";

export function CreatorActivity({ profile }: { profile: PublicCreatorProfile }) {
  return (
    <Card className="min-w-0 gap-1.5 rounded-2xl border border-neutral-200 bg-white p-5 ring-0 sm:px-6">
      <h2 className="text-base font-bold text-neutral-950">Recent activity</h2>
      <p className="text-sm leading-relaxed text-neutral-600">
        {profile.supporters === 0 ? "Be the first to send support." : "No public activity details yet."}
      </p>
    </Card>
  );
}
