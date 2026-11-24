"use client";

import Image from "next/image";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getPublicCreatorProfile,
  type PublicCreatorProfile,
} from "@/src/lib/api";
import { CreatorAbout } from "./creator-about";
import { CreatorActivity } from "./creator-activity";
import { CreatorProfileHeader } from "./creator-profile-header";
import { CreatorSupportCard } from "./creator-support-card";

export function CreatorPage({ username }: { username: string }) {
  const [profile, setProfile] = useState<PublicCreatorProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    getPublicCreatorProfile(username)
      .then(({ data }) => {
        if (active) setProfile(data);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load this creator page.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [username]);

  async function sharePage() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy the link. You can copy it from your browser.");
    }
  }

  if (isLoading) {
    return (
      <main
        className="grid min-h-screen place-items-center bg-[#fafaf8] px-4 text-sm text-neutral-500"
        aria-busy="true"
      >
        <div className="flex items-center gap-3">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          <p>Loading creator page...</p>
        </div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#fafaf8] px-4">
        <Card className="w-full max-w-md rounded-2xl border-neutral-200 bg-white p-2 shadow-sm ring-neutral-200">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-neutral-950">
              Creator page unavailable
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-neutral-500">
              {error || "This creator page could not be found."}
            </p>
            <Button
              className="mt-6 bg-neutral-950 text-white hover:bg-neutral-800"
              render={<Link href="/" />}
            >
              Go to Poysha
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#fafaf8] px-3 pt-4 text-[#101014] sm:px-6 sm:pt-7">
      <div
        className="absolute inset-x-0 top-0 h-[90px] bg-[#eff0f2]"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid w-full max-w-[1196px] grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,.95fr)] lg:gap-[42px]">
        <div className="grid min-w-0 gap-6 lg:gap-[42px]">
          <CreatorProfileHeader
            key={profile.username}
            profile={profile}
            copied={copied}
            onShare={() => void sharePage()}
          />
          <CreatorAbout profile={profile} />
          <CreatorActivity profile={profile} />
        </div>
        <aside>
          <CreatorSupportCard creatorName={profile.fullName} username={profile.username}
            mockCheckoutEnabled={profile.mockCheckoutEnabled} checkoutPaused={profile.checkoutPaused} />
        </aside>
      </div>
      <footer className="relative mx-auto mt-8 flex min-h-24 w-full max-w-[1196px] items-center justify-between gap-4 border-t border-[#e9e8e3] text-xs text-neutral-500">
        <Link
          className="flex items-center gap-2 font-extrabold text-neutral-950"
          href="/"
        >
          <Image src="/poysha-logo.png" alt="" width={28} height={28} className="rounded-lg" />
          Poysha
        </Link>
        <p className="hidden sm:block">Simple support for creators.</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void sharePage()}
        >
          {copied ? "Copied" : "Share page"}
        </Button>
      </footer>
    </main>
  );
}
