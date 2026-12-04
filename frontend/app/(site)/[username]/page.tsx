import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CreatorPage } from "@/src/components/creator/creator-page";
import { getPublicCreator } from "@/src/lib/public-creator";

type CreatorPageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: CreatorPageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicCreator(username.toLowerCase());
  if (!profile) return { title: "Creator page not found | Poysha", robots: { index: false } };

  const title = `${profile.fullName} | Poysha`;
  const description = profile.bio?.trim() || profile.about?.trim().slice(0, 160) || `Visit ${profile.fullName} on Poysha.`;
  const path = `/${encodeURIComponent(profile.username)}`;
  const photo = profile.profilePhoto;
  const image = photo?.startsWith("data:image/jpeg;base64,")
    ? `${path}/share-image`
    : photo || "/poysha-logo.png";

  return {
    metadataBase: new URL("https://poysha.bd"),
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Poysha", images: [{ url: image, alt: profile.fullName }] },
    twitter: { card: "summary", title, description, images: [{ url: image, alt: profile.fullName }] },
  };
}

export default async function PublicCreatorPage({ params, searchParams }: CreatorPageProps) {
  const { username } = await params;
  const canonical = username.toLowerCase();
  if (username !== canonical && /^[a-z0-9_]{1,30}$/.test(canonical)) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      if (value !== undefined) {
        for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
      }
    }
    redirect(`/${canonical}${query.size ? `?${query}` : ""}`);
  }

  const profile = await getPublicCreator(canonical);
  if (!profile) notFound();
  return <CreatorPage profile={profile} />;
}
