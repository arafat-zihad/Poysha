import type { Metadata } from "next";
import { Suspense } from "react";
import { CreatorPage } from "@/src/components/creator/creator-page";

type CreatorPageProps = {
  params: Promise<{ username: string }>;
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

async function CreatorPageContent({ params }: CreatorPageProps) {
  const { username } = await params;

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
      <CreatorPageContent params={props.params} />
    </Suspense>
  );
}
