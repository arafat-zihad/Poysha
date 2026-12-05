import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPage } from "@/src/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Create your account | Poysha",
  description: "Choose your Poysha username and create your creator account.",
};

async function JoinForm({ searchParams }: Pick<PageProps<"/join">, "searchParams">) {
  const { user } = await searchParams;
  const username = typeof user === "string" ? user.trim().toLowerCase() : "";
  return <AuthPage key={username} mode="register" initialUsername={username} />;
}

export default function JoinPage({ searchParams }: PageProps<"/join">) {
  return (
    <Suspense fallback={
      <main className="auth-page join-page" aria-busy="true">
        <div className="auth-card-wrap">
          <div className="auth-card landing-metal-rim" role="status">Loading registration…</div>
        </div>
      </main>
    }>
      <JoinForm searchParams={searchParams} />
    </Suspense>
  );
}
