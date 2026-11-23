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

function initialsFor(username: string) {
  return username.slice(0, 2).toUpperCase();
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
      className="relative flex min-h-[235px] flex-row items-center gap-5 rounded-[30px] border-[#e8e7e2] bg-white px-5 py-7 shadow-[0_2px_3px_rgb(22_22_22/2%),0_16px_38px_rgb(22_22_16/5%)] ring-[#e8e7e2] sm:gap-10 sm:px-9"
      aria-labelledby="creator-name"
    >
      <div className="relative size-[86px] shrink-0 sm:size-[136px]">
        {profile.profilePhoto && !imageUnavailable ? (
          <Image
            className="size-full rounded-full border-[5px] border-white bg-[#ffdf00] object-cover shadow-[0_6px_16px_rgb(0_0_0/12%),0_0_0_1px_#e9e9e5] sm:border-[7px]"
            src={profile.profilePhoto}
            alt={`${profile.username}'s profile`}
            width={136}
            height={136}
            unoptimized
            onError={() => setImageUnavailable(true)}
          />
        ) : (
          <div
            className="grid size-full place-items-center rounded-full border-[5px] border-white bg-[#ffdf00] text-2xl font-extrabold text-neutral-800 shadow-[0_6px_16px_rgb(0_0_0/12%),0_0_0_1px_#e9e9e5] sm:border-[7px] sm:text-[34px]"
            role="img"
            aria-label={`${profile.username}'s profile`}
          >
            {initialsFor(profile.username)}
          </div>
        )}
        <span className="absolute bottom-0 right-0 size-[21px] rounded-full border-2 border-white bg-[#00c76a] shadow-sm sm:bottom-1 sm:right-1 sm:size-[25px] sm:border-[3px]" />
      </div>

      <CardContent className="min-w-0 flex-1 p-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1
              id="creator-name"
              className="break-words text-[25px] font-extrabold leading-tight tracking-[-.8px] sm:text-4xl sm:tracking-[-1.5px]"
            >
              {profile.username}
            </h1>
            <p className="mb-3 mt-1.5 text-sm text-[#77766f] sm:mb-5 sm:mt-2 sm:text-lg">
              is accepting support.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 rounded-full text-neutral-500 hover:bg-neutral-100"
            onClick={onShare}
            aria-label={copied ? "Page link copied" : "Share creator page"}
            title={copied ? "Link copied" : "Share page"}
          >
            {copied ? <Check /> : <Share2 />}
          </Button>
        </div>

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
