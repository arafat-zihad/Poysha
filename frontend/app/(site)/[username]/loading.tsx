import { Card } from "@/components/ui/card";
import { CreatorPageLayout } from "@/src/components/creator/creator-page";

const placeholder = "rounded bg-neutral-200/80 motion-safe:animate-pulse";

export default function LoadingCreatorPage() {
  return (
    <CreatorPageLayout loading>
      <p role="status" className="sr-only">Loading creator page…</p>
      <Card aria-hidden="true" className="gap-4 rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm ring-0 sm:gap-5 sm:p-6">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 sm:gap-4">
          <div className={`${placeholder} size-16 rounded-full sm:size-[108px]`} />
          <div className="grid gap-2">
            <div className={`${placeholder} h-7 w-3/4 sm:h-9`} />
            <div className={`${placeholder} h-4 w-full max-w-60`} />
            <div className={`${placeholder} h-8 w-3/4 max-w-44 rounded-full`} />
          </div>
          <div className={`${placeholder} size-10 self-start rounded-full`} />
        </div>
      </Card>
      <Card aria-hidden="true" className="gap-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm ring-0 sm:p-5">
        <div className={`${placeholder} h-6 w-44 max-w-full`} />
        <div className="grid grid-cols-3 gap-2">
          <div className={`${placeholder} h-11`} />
          <div className={`${placeholder} h-11`} />
          <div className={`${placeholder} h-11`} />
        </div>
        <div className={`${placeholder} h-12`} />
        <div className={`${placeholder} h-12 rounded-full`} />
      </Card>
    </CreatorPageLayout>
  );
}
