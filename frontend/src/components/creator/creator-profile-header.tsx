"use client";

import Image from "next/image";
import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import type { PublicCreatorProfile } from "@/src/lib/api";

function initialsFor(fullName: string) {
  const words = fullName.trim().split(/\s+/);
  return (words.length > 1
    ? words.slice(0, 2).map((word) => Array.from(word)[0]).join("")
    : Array.from(words[0]).slice(0, 2).join("")
  ).toUpperCase();
}

export function CreatorProfileHeader({
  profile,
  copied,
  onShare,
}: {
  profile: PublicCreatorProfile;
  copied: boolean;
  onShare: () => void;
}) {
  const [imageUnavailable, setImageUnavailable] = useState(false);

  return (
    <Card
      className="relative grid min-h-[218px] grid-cols-[auto_minmax(0,1fr)] items-start gap-4 rounded-[30px] border-[#e8e7e2] bg-white px-5 py-7 shadow-[0_2px_3px_rgb(22_22_22/2%),0_16px_38px_rgb(22_22_16/5%)] ring-[#e8e7e2] sm:gap-10 sm:px-8 sm:py-8"
      aria-labelledby="creator-name"
    >
      <div className="relative size-[76px] sm:size-[128px]">
        {profile.profilePhoto && !imageUnavailable ? (
          <Image
            className="size-full rounded-full border-[5px] border-white bg-[#ffdf00] object-cover shadow-[0_6px_16px_rgb(0_0_0/12%),0_0_0_1px_#e9e9e5] sm:border-[7px]"
            src={profile.profilePhoto}
            alt={`${profile.fullName}'s profile`}
            width={136}
            height={136}
            unoptimized
            onError={() => setImageUnavailable(true)}
          />
        ) : (
          <div
            className="grid size-full place-items-center rounded-full border-[5px] border-white bg-[#ffdf00] text-2xl font-extrabold text-neutral-800 shadow-[0_6px_16px_rgb(0_0_0/12%),0_0_0_1px_#e9e9e5] sm:border-[7px] sm:text-[34px]"
            role="img"
            aria-label={`${profile.fullName}'s profile`}
          >
            {initialsFor(profile.fullName)}
          </div>
        )}
      </div>

      <CardContent className="min-w-0 p-0 sm:pt-2.5">
        <h1
          id="creator-name"
          className="break-words pr-7 text-[25px] font-extrabold leading-tight tracking-[-.8px] sm:pr-10 sm:text-4xl sm:tracking-[-1.5px]"
        >
          {profile.fullName}
        </h1>
        <p className="mb-3 mt-1.5 text-sm text-[#77766f] sm:mb-5 sm:mt-2 sm:text-lg">
          is accepting support.
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-4 top-4 size-8 rounded-full text-neutral-500 hover:bg-neutral-100 sm:right-5 sm:top-5"
          onClick={onShare}
          aria-label={copied ? "Page link copied" : "Share creator page"}
          title={copied ? "Link copied" : "Share page"}
        >
          {copied ? <Check /> : <Share2 />}
        </Button>

        <div className="flex flex-wrap gap-2.5">
          <span className="inline-flex min-h-[32px] items-center gap-2 rounded-full border border-[#e7e5df] bg-white px-3.5 text-[10px] font-extrabold uppercase tracking-[1px] text-[#55544f] shadow-sm sm:min-h-[35px]">
            <span aria-hidden="true">🇧🇩</span> Bangladesh
          </span>
          <span className="inline-flex min-h-[32px] items-center rounded-full border border-[#ffe66c] bg-[#fffdf3] px-3.5 text-[10px] font-extrabold uppercase tracking-[1px] text-[#8d5b00] sm:min-h-[35px]">
            {profile.supporters}{" "}
            {profile.supporters === 1 ? "supporter" : "supporters"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
