"use client";

import { Button } from "@/components/ui/button";

export function PageError({ retry }: { retry: () => void }) {
  return (
    <main className="grid min-h-svh place-items-center bg-neutral-50 p-5 text-neutral-950">
      <section aria-labelledby="page-error-title" className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center">
        <h1 id="page-error-title" className="text-xl font-semibold">Could not load this page</h1>
        <p className="mt-2 text-sm text-neutral-600">Please try again.</p>
        <Button type="button" className="mt-5 h-10 bg-neutral-950 px-4 text-white" onClick={retry}>Try again</Button>
      </section>
    </main>
  );
}
