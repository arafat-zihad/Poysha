import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { PublicCreatorProfile } from "@/src/lib/api";

export function CreatorActivity({ profile }: { profile: PublicCreatorProfile }) {
  return (
    <Card className="gap-0 rounded-[26px] border-[#e8e7e2] bg-white p-5 shadow-none ring-[#e8e7e2] sm:rounded-[30px] sm:p-[34px]">
      <CardHeader className="flex flex-row items-center justify-between gap-3 px-0 pb-6">
        <h2 className="text-xl font-bold tracking-[-.6px] text-neutral-950 sm:text-[23px]">
          Recent Activity
        </h2>
        <span className="flex shrink-0 items-center gap-2 text-[9px] font-bold uppercase tracking-[1.2px] text-[#95948d] sm:text-[10px]">
          <span className="size-2 rounded-full bg-[#00c792]" />
          Live feed
        </span>
      </CardHeader>
      <CardContent className="grid min-h-[190px] place-items-center gap-2 rounded-[18px] border border-dashed border-[#deddd6] bg-[#fcfcfa] px-4 py-6 text-center">
        <span className="mb-1 text-[34px]" aria-hidden="true">
          🚀
        </span>
        {profile.supporters === 0 ? (
          <p className="m-0 text-sm text-[#77766f]">
            Be the first to support{" "}
            <strong className="text-neutral-950">{profile.fullName}</strong>!
          </p>
        ) : (
          <p className="m-0 text-sm text-[#77766f]">
            Support activity details will appear here.
          </p>
        )}
        <span className="text-xs text-[#aaa9a1]">
          Your support will show up here.
        </span>
      </CardContent>
    </Card>
  );
}
