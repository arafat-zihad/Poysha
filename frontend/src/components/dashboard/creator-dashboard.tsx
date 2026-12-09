"use client";

// @refresh reset

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  Home,
  LoaderCircle,
  LogOut,
  Settings,
  Wallet,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  ApiError,
  getCurrentAccount,
  getEarningsSummary,
  logoutCreator,
  updateCreatorProfile,
  type Account,
  type CreatorProfileUpdate,
  type EarningsSummary,
} from "@/src/lib/api";
import { CreatorSupporters } from "./creator-supporters";
import { DashboardSectionHeading } from "./dashboard-section-heading";
import { useSiteHost } from "@/src/lib/use-site-host";
import { withdrawalCurrency } from "@/src/lib/withdrawals";

type DashboardSection = "home" | "analytics" | "withdrawals" | "settings";
type IconType = typeof Home;

const dashboardContainer = "mx-auto w-full max-w-[1120px] px-4 sm:px-8 lg:px-10";

function DashboardSectionLoading() {
  return <p role="status" className="text-sm text-neutral-500">Loading section…</p>;
}

const CreatorAnalytics = dynamic(() => import("./creator-analytics").then((module) => module.CreatorAnalytics), {
  loading: DashboardSectionLoading,
});
const CreatorWithdrawalsPanel = dynamic(() => import("./creator-withdrawals").then((module) => module.CreatorWithdrawalsPanel), {
  loading: DashboardSectionLoading,
});
const CreatorProfileSettings = dynamic(() => import("./creator-profile-settings").then((module) => module.CreatorProfileSettings), {
  loading: DashboardSectionLoading,
});

const navigation: {
  id: DashboardSection;
  label: string;
  icon: IconType;
}[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "withdrawals", label: "Withdraw", icon: Wallet },
  { id: "settings", label: "Settings", icon: Settings },
];

function ProfileAvatar({
  profile,
  className = "",
}: {
  profile: Account;
  className?: string;
}) {
  const initials = profile.fullName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-black/5 bg-(--yellow) font-bold text-neutral-800 ${className}`}
      role={profile.profilePhoto ? "img" : undefined}
      aria-label={
        profile.profilePhoto
          ? `${profile.fullName}'s profile photo`
          : undefined
      }
      style={
        profile.profilePhoto
          ? { backgroundImage: `url("${profile.profilePhoto}")`, backgroundPosition: "center", backgroundSize: "cover" }
          : undefined
      }
    >
      {!profile.profilePhoto && initials}
    </div>
  );
}

function DashboardNavItem({
  active,
  icon: Icon,
  label,
  href,
}: {
  active?: boolean;
  icon: IconType;
  label: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`dashboard-nav-link flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
        active
          ? "landing-metal-rim dashboard-metal-subtle text-neutral-950"
          : "text-slate-600 hover:bg-neutral-50 hover:text-neutral-950"
      }`}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={1.8} />
      <span>{label}</span>
    </Link>
  );
}

export function CreatorDashboard({ username }: { username: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const section = navigation.find(({ id }) => id === searchParams.get("section"))?.id ?? "home";
  const dashboardPath = `/dashboard/${encodeURIComponent(username)}`;
  const publicPath = `/${encodeURIComponent(username)}`;
  const [accountAttempt, setAccountAttempt] = useState(0);
  const [profile, setProfile] = useState<Account | null>(null);
  const [earnings, setEarnings] = useState<EarningsSummary | null>(null);
  const [earningsUnavailable, setEarningsUnavailable] = useState(false);
  const [earningsAttempt, setEarningsAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [copiedLink, setCopiedLink] = useState("");
  const [manualLink, setManualLink] = useState("");
  const copyDialog = useRef<HTMLDialogElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const sectionContent = useRef<HTMLDivElement>(null);
  const previousSection = useRef(section);
  const [hasOpenedSettings, setHasOpenedSettings] = useState(section === "settings");
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const siteHost = useSiteHost();
  const publicUrl = `${siteHost}${publicPath}`;
  const isCopied = copiedLink === publicUrl;

  // Mount Settings on its first visit and keep its local draft while switching sections.
  if (section === "settings" && !hasOpenedSettings) setHasOpenedSettings(true);

  function sectionHref(id: DashboardSection) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === "home") params.delete("section");
    else params.set("section", id);
    return params.size ? `${dashboardPath}?${params}` : dashboardPath;
  }

  useEffect(() => {
    if (previousSection.current === section) return;
    previousSection.current = section;
    sectionContent.current?.focus({ preventScroll: true });
  }, [section]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  useEffect(() => {
    if (!manualLink) return;
    const dialog = copyDialog.current;
    if (!dialog?.open) dialog?.showModal();
    dialog?.querySelector("input")?.select();
  }, [manualLink]);

  useEffect(() => {
    let isCurrent = true;
    let isRedirecting = false;

    getCurrentAccount()
      .then((accountResult) => {
        if (!isCurrent) return;

        const account = accountResult.data;
        if (!account.username) {
          throw new Error("This account does not have a creator profile.");
        }

        if (account.username !== username) {
          isRedirecting = true;
          router.replace(`/dashboard/${encodeURIComponent(account.username)}${window.location.search}`);
          return;
        }

        setProfile(account);
      })
      .catch((loadError: unknown) => {
        if (!isCurrent) return;
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Could not load your dashboard.";

        if (loadError instanceof ApiError && loadError.status === 401) {
          isRedirecting = true;
          router.replace("/login");
          return;
        }

        setError(message);
      })
      .finally(() => {
        if (isCurrent && !isRedirecting) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [accountAttempt, router, username]);

  const earningsAccountId = section === "home" ? profile?.id : undefined;
  useEffect(() => {
    if (!earningsAccountId) return;
    let currentRequest: AbortController;

    function refreshEarnings() {
      currentRequest?.abort();
      const controller = new AbortController();
      currentRequest = controller;
      getEarningsSummary(controller.signal)
        .then(({ data }) => {
          if (controller.signal.aborted) return;
          setEarnings(data);
          setEarningsUnavailable(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setEarningsUnavailable(true);
        });
    }

    refreshEarnings();
    window.addEventListener("focus", refreshEarnings);
    return () => {
      currentRequest.abort();
      window.removeEventListener("focus", refreshEarnings);
    };
  }, [earningsAccountId, earningsAttempt]);

  async function copyProfileUrl() {
    const link = new URL(publicPath, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(publicUrl);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedLink(""), 2000);
    } catch {
      setCopiedLink("");
      setManualLink(link);
    }
  }

  async function saveProfile(changes: CreatorProfileUpdate) {
    if (!profile) return;

    setIsSaving(true);
    setSaveError("");
    setNotice("");

    try {
      const result = await updateCreatorProfile({ ...changes, profileRevision: profile.profileRevision });
      if (result.data.username && result.data.username !== username) {
        router.replace(`/dashboard/${encodeURIComponent(result.data.username)}${window.location.search}`);
      }
      setProfile({ ...profile, ...result.data });
      setNotice("Your profile has been updated.");
    } catch (cause) {
      setSaveError(
        cause instanceof Error
          ? cause.message
          : "Could not save your profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function signOut() {
    setIsLoggingOut(true);
    setError("");

    try {
      await logoutCreator();
      router.replace("/login");
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "Could not log out. Please try again.",
      );
      setIsLoggingOut(false);
    }
  }

  if (isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f7f8]">
        <div role="status" className="flex items-center gap-3 text-sm text-neutral-500">
          <LoaderCircle className="size-5 motion-safe:animate-spin" />
          <span>Loading your creator dashboard...</span>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f7f8] px-5">
        <Card className="w-full max-w-md rounded-2xl border-neutral-200 bg-white p-2 shadow-sm">
          <CardContent className="px-6 py-10 text-center">
            <h1 className="text-[1.75rem] font-semibold text-neutral-950 sm:text-[2rem]">
              We couldn&apos;t load your dashboard
            </h1>
            <p className="mt-3 text-base leading-6 text-neutral-500">
              {error || "Please log in and try again."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button className="bg-neutral-950 text-white hover:bg-neutral-800" onClick={() => {
                setError("");
                setIsLoading(true);
                setAccountAttempt((value) => value + 1);
              }}>Try again</Button>
              <Link href="/login" className={buttonVariants({ variant: "outline" })}>Go to login</Link>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  const title = navigation.find(({ id }) => id === section)?.label ?? "Home";

  return (
    <main className="min-h-screen bg-[#f7f7f8] text-neutral-950 [--dashboard-header-height:4rem]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[270px] flex-col border-r border-neutral-200 bg-white px-4 pb-4 lg:flex">
        <Link
          href="/"
          className="mb-10 flex h-(--dashboard-header-height) shrink-0 items-center gap-2.5 border-b border-transparent px-2"
          aria-label="Poysha home"
        >
          <Image
            src="/poysha-logo.png"
            alt=""
            width={34}
            height={34}
            className="size-[34px] rounded-lg"
          />
          <span className="text-[21px] font-extrabold tracking-tight">
            Poysha<span className="text-[#d4b500]">.</span>
          </span>
        </Link>

        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
          Creator space
        </p>
        <nav className="flex flex-col gap-1" aria-label="Dashboard navigation">
          {navigation.map(({ id, label, icon }) => (
            <DashboardNavItem
              key={id}
              active={section === id}
              icon={icon}
              label={label}
              href={sectionHref(id)}
            />
          ))}
        </nav>

        <div className="mt-auto">
          <Separator className="mb-3 bg-neutral-200" />
          <Button
            variant="ghost"
            className="h-11 w-full justify-start gap-3 px-3 text-sm font-medium text-slate-600 hover:bg-neutral-50 hover:text-neutral-950"
            onClick={() => void copyProfileUrl()}
          >
            {isCopied ? <Check className="interaction-feedback" /> : <Copy />}
            {isCopied ? "Link copied" : "Copy public link"}
          </Button>
          <Button
            variant="ghost"
            className="h-11 w-full justify-start gap-3 px-3 text-sm font-medium text-slate-600 hover:bg-neutral-50 hover:text-neutral-950"
            onClick={() => void signOut()}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? (
              <LoaderCircle className="motion-safe:animate-spin" />
            ) : (
              <LogOut />
            )}
            {isLoggingOut ? "Logging out..." : "Log out"}
          </Button>
          <Link href={sectionHref("settings")} className="mt-3 flex items-center gap-3 border-t border-neutral-200 px-2 pt-4 hover:text-neutral-600" aria-label="Profile settings">
            <ProfileAvatar profile={profile} className="size-10 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{profile.fullName}</p>
              <p className="truncate text-xs text-neutral-500">@{profile.username}</p>
            </div>
            <ChevronRight className="size-4 text-neutral-400" />
          </Link>
        </div>
      </aside>

      <div className="lg:pl-[270px]">
        <header className="sticky top-0 z-10 h-(--dashboard-header-height) border-b border-neutral-200 bg-white/95 backdrop-blur">
          <div className={`${dashboardContainer} flex h-full items-center justify-between gap-3`}>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-neutral-400">Creator space</span>
              <ChevronRight className="size-3.5 text-neutral-400" />
              <span className="font-semibold">{title}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-neutral-500 sm:inline">
                @{profile.username}
              </span>
              <ProfileAvatar profile={profile} className="size-9 text-xs" />
            </div>
          </div>
        </header>

        <div className={`${dashboardContainer} pb-10 pt-7 sm:pt-10`}>
          <nav
            className="mb-6 flex gap-1 rounded-xl border border-neutral-200 bg-white p-1 lg:hidden"
            aria-label="Dashboard navigation"
          >
            {navigation.map(({ id, label, icon: Icon }) => (
              <Link
                key={id}
                href={sectionHref(id)}
                aria-current={section === id ? "page" : undefined}
                className={`dashboard-nav-link flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-medium sm:flex-row sm:gap-2 sm:px-3 ${
                  section === id
                    ? "landing-metal-rim dashboard-metal-subtle text-neutral-950"
                    : "text-neutral-500 hover:bg-neutral-50"
                }`}
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={isLoggingOut}
              aria-label={isLoggingOut ? "Logging out…" : "Log out"}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-50 disabled:opacity-50"
            >
              {isLoggingOut ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : <LogOut className="size-4" />}
            </button>
          </nav>

          <div role="status" className="sr-only">{isCopied ? "Public page link copied." : ""}</div>
          <dialog ref={copyDialog} onClose={() => setManualLink("")} aria-labelledby="public-link-title"
            className="panel-enter m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-lg backdrop:bg-neutral-950/30">
            <h2 id="public-link-title" className="font-semibold">Copy your public link</h2>
            <p className="mt-2 text-sm text-neutral-600">Copy the address below to share your page.</p>
            <input aria-label="Public page URL" readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()}
              className="mt-4 h-11 w-full rounded-lg border border-neutral-300 px-3 text-base" />
            <form method="dialog" className="mt-4 flex justify-end">
              <Button type="submit" variant="outline">Close</Button>
            </form>
          </dialog>

          <div ref={sectionContent} tabIndex={-1} role="region" aria-label={title} className="outline-none">
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}
            {section === "settings" && notice && (
              <div
                role="status"
                className="interaction-feedback mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              >
                <Check className="size-4" />
                {notice}
              </div>
            )}

            {section === "home" && (
              <div className="space-y-5 sm:space-y-6">
                <DashboardSectionHeading title="Home" />
                <Card className="landing-metal-rim dashboard-metal-subtle gap-0 rounded-3xl py-0 shadow-sm ring-0">
                  <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div className="flex min-w-0 items-center gap-4">
                      <ProfileAvatar profile={profile} className="size-14 text-lg ring-2 ring-neutral-200 sm:size-[62px]" />
                      <div className="min-w-0">
                        <h2 className="break-words text-xl font-bold tracking-tight">
                          Hi, {profile.fullName}
                        </h2>
                        <p className="mt-1 break-all text-sm text-neutral-500">
                          {publicUrl}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={publicPath} target="_blank" rel="noopener noreferrer"
                        className={buttonVariants({ variant: "outline", className: "h-11 gap-2 rounded-full px-4" })}>
                        View public page <ArrowUpRight aria-hidden="true" />
                      </a>
                      <Button
                        className="landing-metal-rim dashboard-metal-action h-11 gap-2 rounded-full px-4 font-semibold shadow-md"
                        onClick={() => void copyProfileUrl()}
                      >
                        {isCopied ? <Check className="interaction-feedback" /> : <Copy />}
                        {isCopied ? "Link copied" : "Copy link"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="landing-metal-rim gap-0 rounded-3xl py-0 shadow-sm ring-0">
                  <CardHeader className="px-5 pb-0 pt-5 sm:px-8 sm:pt-8">
                    <CardTitle className="text-xl font-bold tracking-tight">
                      Earnings
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 pb-5 pt-4 sm:px-8 sm:pb-8 sm:pt-5">
                    {earningsUnavailable && (
                      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-neutral-600">
                        <p role="status">{earnings ? "Showing the last loaded balance. Earnings could not be refreshed." : "Earnings are temporarily unavailable."}</p>
                        <Button variant="outline" size="sm" onClick={() => {
                          setEarningsUnavailable(false);
                          setEarningsAttempt((value) => value + 1);
                        }}>Retry earnings</Button>
                      </div>
                    )}
                    {!earnings && !earningsUnavailable && <p role="status" className="sr-only">Loading earnings…</p>}
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-600">
                        Available to withdraw
                      </span>
                      <span className="rounded border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">
                        BDT
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                      <p className="break-all text-[1.75rem] font-bold leading-none tracking-tight tabular-nums sm:text-[2rem]">
                        {earnings ? withdrawalCurrency(earnings.availableAmount) : "—"}
                      </p>
                      <p className="text-sm text-neutral-500">
                        Total earnings <span className="ml-1 font-semibold tabular-nums text-neutral-700">{earnings ? withdrawalCurrency(earnings.totalEarned) : "—"}</span>
                      </p>
                    </div>
                    <Link href={sectionHref("withdrawals")} className={buttonVariants({ variant: "outline", className: "mt-4 h-10 gap-2 rounded-xl px-4" })}>
                      <Wallet aria-hidden="true" />
                      {earnings && Number(earnings.availableAmount) > 0 && !earningsUnavailable ? "Withdraw funds" : "View withdrawals"}
                    </Link>
                    {(!profile.profilePhoto || !profile.bio?.trim()) && (
                      <div className="mt-6 grid gap-3 rounded-2xl border border-neutral-200 bg-neutral-100/75 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-(--yellow) text-lg font-black text-neutral-950">
                            P
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">
                              Make your Poysha page yours
                            </p>
                            <p className="mt-1 text-sm leading-5 text-neutral-500">
                              Add a profile photo and bio so supporters know who they&apos;re cheering for.
                            </p>
                          </div>
                        </div>
                        <Link
                          href={sectionHref("settings")}
                          className={buttonVariants({ variant: "outline", className: "h-10 w-fit gap-2 rounded-xl border-neutral-200 bg-white px-4" })}
                        >
                          Edit profile
                          <ChevronRight />
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <CreatorSupporters key={profile.id} isCopied={isCopied} onCopy={copyProfileUrl} />
              </div>
            )}

            {section === "analytics" && <CreatorAnalytics key={profile.username} username={profile.username ?? username} />}
            {section === "withdrawals" && <CreatorWithdrawalsPanel homeHref={sectionHref("home")} />}

            {hasOpenedSettings && <div hidden={section !== "settings"} className="space-y-5 sm:space-y-6">
              <DashboardSectionHeading
                title="Settings"
                description="Update what supporters see on your creator page."
              />
              <CreatorProfileSettings
                key={`${profile.id}:${profile.profileRevision ?? ""}`}
                profile={profile}
                publicUrl={publicUrl}
                isCopied={isCopied}
                isSaving={isSaving}
                saveError={saveError}
                onCopy={() => void copyProfileUrl()}
                onSave={saveProfile}
              />
            </div>}
          </div>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5 text-xs text-neutral-400">
            <span>Made for creators, with care.</span>
            <span>Poysha · Bangladesh</span>
          </footer>
        </div>
      </div>
    </main>
  );
}
