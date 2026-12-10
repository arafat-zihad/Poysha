"use client";

import Image from "next/image";
import { ArrowUpRight, Check, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PublicCreatorProfile } from "@/src/lib/api";
import { CreatorAbout } from "./creator-about";

function initialsFor(fullName: string) {
  const words = fullName.trim().split(/\s+/);
  return (words.length > 1
    ? words.slice(0, 2).map((word) => Array.from(word)[0]).join("")
    : Array.from(words[0]).slice(0, 2).join("")
  ).toUpperCase();
}

export function CreatorProfileHeader({ profile }: { profile: PublicCreatorProfile }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareNotice, setShareNotice] = useState("");

  async function sharePage() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareNotice("");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setShareNotice("Could not copy the link. You can copy it from your browser.");
    }
  }

  return (
    <Card
      className="min-w-0 gap-4 rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm ring-0 sm:gap-5 sm:p-6"
      aria-labelledby="creator-name"
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 sm:gap-4">
        <div className="landing-metal-rim brand-rim-detail size-16 self-center rounded-full p-0.5 sm:size-[108px]">
          {profile.profilePhoto && !imageUnavailable ? (
            <Image
              className="size-full rounded-full bg-(--yellow) object-cover"
              src={profile.profilePhoto}
              alt={`${profile.fullName}'s profile`}
              width={136}
              height={136}
              unoptimized
              onError={() => setImageUnavailable(true)}
            />
          ) : (
            <div
              className="grid size-full place-items-center rounded-full bg-[#ffed9b] text-lg font-extrabold text-neutral-900 sm:text-2xl"
              role="img"
              aria-label={`${profile.fullName}'s profile`}
            >
              {initialsFor(profile.fullName)}
            </div>
          )}
        </div>

        <div className="min-w-0 self-center">
          <h1 id="creator-name" className="[overflow-wrap:anywhere] text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-[2rem]">
            {profile.fullName}
          </h1>
          <p className="mt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-[1rem] leading-relaxed text-neutral-700">
            {profile.bio?.trim() || "is accepting support."}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-[.75rem] font-extrabold uppercase tracking-[.08em] text-neutral-700">
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 shadow-sm sm:px-3">
              <span aria-hidden="true" className="text-sm leading-none">🇧🇩</span>
              Bangladesh
            </span>
            <span className="landing-metal-rim inline-flex min-h-8 items-center rounded-full px-2.5 [--metal-fill:#f4f5f7] sm:px-3">
              {profile.supporters} {profile.supporters === 1 ? "supporter" : "supporters"}
            </span>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-10 rounded-full text-neutral-600 hover:bg-neutral-100"
          onClick={() => void sharePage()}
          aria-label={copied ? "Page link copied" : "Share creator page"}
          title={copied ? "Link copied" : "Share page"}
        >
          {copied ? <Check className="interaction-feedback" /> : <Share2 />}
        </Button>
      </div>
      <p role="status" className={shareNotice ? "text-sm text-neutral-700" : "sr-only"}>
        {shareNotice || (copied ? "Page link copied." : "")}
      </p>
      <CreatorAbout about={profile.about} />
      {profile.featuredLink && (
        <a href={profile.featuredLink} target="_blank" rel="noreferrer"
          className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-neutral-200 px-4 py-2 text-sm font-semibold text-neutral-900 hover:bg-neutral-50">
          <span className="[overflow-wrap:anywhere]">{new URL(profile.featuredLink).hostname}</span>
          <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
        </a>
      )}
    </Card>
  );
}
