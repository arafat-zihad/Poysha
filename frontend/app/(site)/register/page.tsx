import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPage } from "@/src/components/auth/auth-page";

export const metadata: Metadata = { title: "Create your page | Poysha" };

type RegisterPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

async function RegisterPageContent({ searchParams }: RegisterPageProps) {
  const { username } = await searchParams;

  return (
    <AuthPage
      mode="register"
      initialUsername={typeof username === "string" ? username : ""}
    />
  );
}

export default function RegisterPage(props: RegisterPageProps) {
  return (
    <Suspense
      fallback={
        <main className="auth-page" aria-busy="true">
          <section className="auth-card-wrap">
            <p>Loading registration form...</p>
          </section>
        </main>
      }
    >
      <RegisterPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
