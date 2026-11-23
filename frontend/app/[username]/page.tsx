import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreatorPage } from "@/src/components/creator/creator-page";

type CreatorPageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
}: CreatorPageProps): Promise<Metadata> {
  const { username } = await params;

  return {
    title: `Support @${username} | Poysha`,
    description: `Support ${username} on Poysha.`,
  };
}

async function CreatorPageContent({ params, searchParams }: CreatorPageProps) {
  const { username } = await params;
  const canonical = username.toLowerCase();
  if (canonical !== username && /^[a-z0-9_]{1,30}$/.test(canonical) && canonical !== "login" && canonical !== "register") {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      if (value !== undefined) {
        for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
      }
    }
    redirect(`/${canonical}${query.size ? `?${query}` : ""}`);
  }

  return <CreatorPage username={username} />;
}

export default function PublicCreatorPage(props: CreatorPageProps) {
  return (
    <Suspense
      fallback={
        <main
          className="grid min-h-screen place-items-center bg-[#fafaf8] text-sm text-neutral-500"
          aria-busy="true"
        >
          Loading creator page...
        </main>
      }
    >
      <CreatorPageContent {...props} />
    </Suspense>
  );
}
