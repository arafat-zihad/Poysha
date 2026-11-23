import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PublicCreatorProfile } from "@/src/lib/api";

export function CreatorAbout({ profile }: { profile: PublicCreatorProfile }) {
  return (
    <Card className="gap-0 rounded-[26px] border-[#e8e7e2] bg-white px-5 py-6 shadow-none ring-[#e8e7e2] sm:rounded-[30px] sm:px-[34px] sm:py-9">
      <CardHeader className="gap-0 px-0 pb-4">
        <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[2px] text-[#96958e]">
          About
        </p>
        <CardTitle className="break-words border-b border-[#e9e8e3] pb-4 text-[23px] font-bold tracking-[-.5px] text-neutral-950">
          {profile.fullName}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-0 pt-0">
        <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.8] text-[#44433e]">
          {profile.bio ||
            "This creator hasn't written a bio yet, but they are awesome!"}
        </p>
      </CardContent>
    </Card>
  );
}
