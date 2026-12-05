import type { PublicCreatorProfile } from "@/src/lib/api";

export function CreatorAbout({ about }: { about: PublicCreatorProfile["about"] }) {
  if (!about?.trim()) return null;

  return (
    <div className="border-t border-neutral-200 pt-4 sm:pt-5">
      <h2 className="text-[1rem] font-bold text-neutral-950">About</h2>
      <p className="mt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-[1rem] leading-relaxed text-neutral-700">
        {about}
      </p>
    </div>
  );
}
