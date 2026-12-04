import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import type { PublicCreatorProfile } from "@/src/lib/api";
import { CreatorProfileHeader } from "./creator-profile-header";
import { CreatorSupportCard } from "./creator-support-card";

export function CreatorPageLayout({ children, loading = false }: {
  children: ReactNode;
  loading?: boolean;
}) {
  return (
    <main aria-busy={loading || undefined} className="flex min-h-screen flex-col bg-gradient-to-b from-[#f0f2f5] via-[#fafaf8] to-[#fafaf8] px-4 pt-7 text-[#101014] sm:px-6 lg:pt-16">
      <div className="mx-auto mb-8 grid w-full max-w-[680px] grid-cols-1 items-start gap-5 lg:max-w-[1080px] lg:grid-cols-[minmax(0,1fr)_minmax(360px,380px)] lg:gap-6">
        {children}
      </div>
      <footer className="mx-auto mt-auto grid w-full justify-items-center gap-3 py-6 text-center sm:gap-4 sm:py-7">
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold text-neutral-600">
          <Link href="/" className="hover:text-neutral-950 hover:underline">Home</Link>
          {!loading && <a href="#creator-support-heading" className="hover:text-neutral-950 hover:underline">Support</a>}
        </nav>
        <Link
          className={cn(buttonVariants(), "creator-support-submit landing-metal-rim h-10 rounded-full px-5")}
          href="/register"
        >
          Start your Poysha page <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </footer>
    </main>
  );
}

export function CreatorPage({ profile }: { profile: PublicCreatorProfile }) {
  return (
    <CreatorPageLayout>
      <CreatorProfileHeader key={profile.username} profile={profile} />
      <aside aria-labelledby="creator-support-heading" className="min-w-0">
        <CreatorSupportCard
          key={profile.username}
          creatorName={profile.fullName}
          username={profile.username}
          mockCheckoutEnabled={profile.mockCheckoutEnabled}
          checkoutPaused={profile.checkoutPaused}
        />
      </aside>
    </CreatorPageLayout>
  );
}
