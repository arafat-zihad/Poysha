import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function CreatorNotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-[#fafaf8] p-4">
      <section aria-labelledby="creator-not-found-title" className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm">
        <h1 id="creator-not-found-title" className="text-xl font-semibold text-neutral-950">Creator page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          This creator page may have moved or is no longer available.
        </p>
        <Link href="/" className={buttonVariants({ className: "mt-5 h-10 bg-neutral-950 px-4 text-white" })}>
          Go to Poysha
        </Link>
      </section>
    </main>
  );
}
