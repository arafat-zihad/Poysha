"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Copy, ExternalLink, LoaderCircle, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Account, CreatorProfileUpdate } from "@/src/lib/api";
import { normalizeUsername } from "@/src/lib/validations";

import { preparePhoto } from "@/src/lib/profile-photo";

function externalUrl(value: string, allowCredentials = false) {
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || (!allowCredentials && (url.username || url.password))) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function CreatorProfileSettings({
  profile, publicUrl, isCopied, isSaving, saveError, onCopy, onSave,
}: {
  profile: Account;
  publicUrl: string;
  isCopied: boolean;
  isSaving: boolean;
  saveError: string;
  onCopy: () => void;
  onSave: (changes: CreatorProfileUpdate) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [username, setUsername] = useState(profile.username ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [about, setAbout] = useState(profile.about ?? "");
  const [featuredLink, setFeaturedLink] = useState(profile.featuredLink ?? "");
  const [photoUrl, setPhotoUrl] = useState(profile.profilePhoto?.startsWith("data:") ? "" : profile.profilePhoto ?? "");
  const [uploadedPhoto, setUploadedPhoto] = useState(profile.profilePhoto?.startsWith("data:image/jpeg;base64,") ? profile.profilePhoto : null);
  const [preview, setPreview] = useState<{ src: string; loaded: boolean }>();
  const [photoError, setPhotoError] = useState("");
  const [isPreparing, setIsPreparing] = useState(false);

  const link = photoUrl.trim();
  const source = uploadedPhoto ?? externalUrl(link, true);
  const photoChanged = source !== profile.profilePhoto;
  const previewFailed = Boolean(source && preview?.src === source && !preview.loaded);
  const previewPending = Boolean(source && photoChanged && preview?.src !== source);
  const invalidLink = Boolean(link && !source);
  const featuredUrl = externalUrl(featuredLink.trim());
  const invalidFeatured = Boolean(featuredLink.trim() && (!featuredUrl || featuredUrl.length > 2048));
  const busy = isPreparing || isSaving;
  const dirty = fullName.trim() !== profile.fullName || username !== (profile.username ?? "") ||
    bio.trim() !== (profile.bio ?? "") || about.trim() !== (profile.about ?? "") || photoChanged || invalidLink ||
    featuredUrl !== (profile.featuredLink ?? null) || invalidFeatured;
  const canSave = dirty && !busy && Boolean(fullName.trim() && username) && !invalidLink && !invalidFeatured &&
    !previewPending && !(photoChanged && previewFailed);
  const photoMessage = photoError || (invalidLink
    ? "Enter a valid HTTP or HTTPS image URL."
    : previewFailed ? "This image could not load. Try a direct image link or upload a file."
    : previewPending ? "Checking image…" : "");

  async function selectPhoto(file: File) {
    setPhotoError("");
    setIsPreparing(true);
    try {
      const photo = await preparePhoto(file);
      if (photo !== source) setPreview(undefined);
      setUploadedPhoto(photo);
      setPhotoUrl("");
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not open this image.");
    } finally {
      setIsPreparing(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    void onSave({ fullName: fullName.trim(), username, bio, about, profilePhoto: source, featuredLink: featuredUrl });
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card className="min-w-0 gap-5 rounded-2xl border border-neutral-200 bg-white py-5 shadow-sm ring-0 sm:py-6">
          <CardHeader className="px-5 sm:px-6">
            <CardTitle className="text-xl font-semibold">Public profile</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 px-5 sm:px-6">
            <div className="grid gap-2">
              <Label htmlFor="settings-full-name">Full name</Label>
              <Input id="settings-full-name" autoComplete="name" required maxLength={100} value={fullName}
                onChange={(event) => setFullName(event.target.value)} className="md:text-base h-10 border-neutral-200" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="settings-username">Username</Label>
              <div className="relative">
                <span aria-hidden="true" className="absolute inset-y-0 left-3 grid place-items-center text-neutral-500">@</span>
                <Input id="settings-username" autoComplete="off" required maxLength={30} pattern="[a-z0-9_]+"
                  aria-describedby="settings-username-help" value={username}
                  onChange={(event) => setUsername(normalizeUsername(event.target.value))} className="md:text-base h-10 border-neutral-200 pl-8" />
              </div>
              <p id="settings-username-help" className="text-sm leading-5 text-neutral-500">
                Changing your username gives you a new public link and starts analytics for the new link.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="settings-bio">Bio</Label>
              <Textarea id="settings-bio" rows={2} maxLength={300} value={bio} aria-describedby="settings-bio-count"
                onChange={(event) => setBio(event.target.value)} placeholder="Write a short introduction for under your name."
                className="md:text-base resize-y border-neutral-200 px-3 py-2" />
              <p id="settings-bio-count" className="text-right text-sm text-neutral-500">{bio.length} / 300</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="settings-about">About</Label>
              <Textarea id="settings-about" rows={5} maxLength={2000} value={about} aria-describedby="settings-about-count"
                onChange={(event) => setAbout(event.target.value)} placeholder="Tell supporters more about your work."
                className="md:text-base min-h-28 resize-y border-neutral-200 px-3 py-2" />
              <p id="settings-about-count" className="text-right text-sm text-neutral-500">{about.length} / 2000</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="settings-featured-link">Featured link</Label>
              <Input id="settings-featured-link" type="url" value={featuredLink} maxLength={2048}
                placeholder="https://example.com" onChange={(event) => setFeaturedLink(event.target.value)}
                aria-invalid={invalidFeatured || undefined} aria-describedby={invalidFeatured ? "featured-link-error" : undefined}
                className="md:text-base h-10 border-neutral-200" />
              {invalidFeatured && <p id="featured-link-error" className="text-sm text-red-700">Enter a full HTTP or HTTPS link.</p>}
            </div>
          </CardContent>
        </Card>

        <div className="grid min-w-0 content-start gap-5">
          <Card className="min-w-0 gap-4 rounded-2xl border border-neutral-200 bg-white py-5 shadow-sm ring-0 sm:py-6">
            <CardHeader className="px-5 sm:px-6">
              <CardTitle className="text-xl font-semibold">Profile photo</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 px-5 sm:px-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#ffdf00] text-xl font-bold text-neutral-900">
                  {fullName.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase()}
                  {source && !previewFailed && (
                    <Image key={source} src={source} alt="Profile photo preview" fill sizes="80px" unoptimized
                      className="object-cover" onLoad={() => setPreview({ src: source, loaded: true })}
                      onError={() => setPreview({ src: source, loaded: false })} />
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 focus-within:ring-2 focus-within:ring-neutral-500">
                    <Upload className="size-4" aria-hidden="true" />
                    {isPreparing ? "Preparing…" : "Upload photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = "";
                        if (file) void selectPhoto(file);
                      }} />
                  </Label>
                  {(source || photoUrl) && (
                    <Button type="button" variant="ghost" size="lg" onClick={() => {
                      setUploadedPhoto(null);
                      setPhotoUrl("");
                      setPreview(undefined);
                      setPhotoError("");
                    }}>Remove</Button>
                  )}
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="settings-photo-url">Or use an image link</Label>
                <Input id="settings-photo-url" type="url" placeholder="https://example.com/photo.jpg"
                  value={photoUrl} className="md:text-base h-10 border-neutral-200"
                  aria-invalid={invalidLink || previewFailed} aria-describedby="settings-photo-status"
                  onChange={(event) => {
                    const value = event.target.value;
                    if (externalUrl(value.trim(), true) !== source) setPreview(undefined);
                    setUploadedPhoto(null);
                    setPhotoUrl(value);
                    setPhotoError("");
                  }} />
                <p id="settings-photo-status" role="status" className={`text-sm leading-5 ${photoError || invalidLink || previewFailed ? "text-red-700" : "text-neutral-500"}`}>
                  {photoMessage || "JPG, PNG, or WebP up to 10 MB."}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="landing-metal-rim dashboard-metal-subtle gap-3 rounded-2xl py-4 shadow-sm ring-0">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6">
              <div className="min-w-0">
                <p className="font-semibold">Public page</p>
                <p className="mt-1 break-all text-sm text-neutral-500">{publicUrl}</p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="icon" aria-label={isCopied ? "Public link copied" : "Copy public link"} onClick={onCopy}>
                  {isCopied ? <Check className="interaction-feedback" /> : <Copy />}
                </Button>
                <Button variant="outline" size="icon" aria-label="View public page" nativeButton={false}
                  render={<Link href={`/${encodeURIComponent(profile.username ?? "")}`} />}>
                  <ExternalLink />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </fieldset>
      <div className="sticky bottom-0 z-10 mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm md:static md:border-0 md:bg-transparent md:p-0 md:shadow-none">
        {saveError && <p role="alert" className="basis-full text-sm text-red-800">{saveError}</p>}
        <p role="status" className="text-sm text-neutral-600">{dirty ? "Unsaved changes" : ""}</p>
        <Button type="submit" disabled={!canSave} className="landing-metal-rim dashboard-metal-action min-h-11 px-5 text-base">
          {isSaving && <LoaderCircle className="motion-safe:animate-spin" />}
          {isSaving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
