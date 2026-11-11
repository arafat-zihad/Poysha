import type { Metadata } from "next";
import { Suspense } from "react";
import { CreatorDashboard } from "@/src/components/dashboard/creator-dashboard";

export const metadata: Metadata = {
  title: "Creator dashboard | Poysha",
};

async function DashboardContent({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  return <CreatorDashboard username={username} />;
}

export default function DashboardPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            color: "#77776d",
            background: "#f7f7f4",
            fontSize: 13,
          }}
        >
          Loading your creator dashboard...
        </main>
      }
    >
      <DashboardContent params={params} />
    </Suspense>
  );
}
