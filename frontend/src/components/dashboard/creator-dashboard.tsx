"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Heart,
  Home,
  LoaderCircle,
  LogOut,
  Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  getCurrentCreator,
  getEarningsSummary,
  logoutCreator,
  updateCreatorProfile,
  type CreatorAccount,
  type CreatorProfileUpdate,
  type EarningsSummary,
} from "@/src/lib/api";
import { CreatorProfileSettings } from "./creator-profile-settings";
import { CreatorAnalytics } from "./creator-analytics";
import { useSiteHost } from "@/src/lib/use-site-host";

type DashboardSection = "home" | "analytics" | "settings";
type IconType = typeof Home;

const navigation: {
  id: DashboardSection;
  label: string;
  icon: IconType;
}[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

function formatAmount(amount: string | undefined, currency = "BDT") {
  if (amount === undefined) return "—";
  const parsedAmount = Number(amount);

  if (!Number.isFinite(parsedAmount)) {
    return "0";
  }

  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(parsedAmount);
}

function ProfileAvatar({
  profile,
  className = "",
}: {
  profile: CreatorAccount;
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
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-black/5 bg-[#ffdf00] font-bold text-neutral-800 ${className}`}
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
  onClick,
}: {
  active?: boolean;
  icon: IconType;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
        active
          ? "bg-neutral-100 text-neutral-950"
          : "text-slate-600 hover:bg-neutral-50 hover:text-neutral-950"
      }`}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-7">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
        {eyebrow}
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-[34px]">
        {title}
      </h1>
      <p className="mt-2 text-sm text-neutral-500">{description}</p>
    </div>
  );
}

export function CreatorDashboard({ username }: { username: string }) {
  const router = useRouter();
  const [section, setSection] = useState<DashboardSection>("home");
  const [profile, setProfile] = useState<CreatorAccount | null>(null);
  const [earnings, setEarnings] = useState<EarningsSummary | null>(null);
  const [earningsUnavailable, setEarningsUnavailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const siteHost = useSiteHost();
  const publicUrl = `${siteHost}/${username}`;

  useEffect(() => {
    let isCurrent = true;

    getCurrentCreator()
      .then((accountResult) => {
        if (!isCurrent) return;

        const account = accountResult.data;
        if (!account.username) {
          throw new Error("This account does not have a creator profile.");
        }

        if (account.username !== username) {
          router.replace(`/dashboard/${encodeURIComponent(account.username)}`);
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

        if (
          message.includes("Authentication required") ||
          message.includes("Invalid or expired")
        ) {
          router.replace("/login");
          return;
        }

        setError(message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [router, username]);

  const accountId = profile?.id;
  useEffect(() => {
    if (!accountId) return;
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
  }, [accountId]);

  async function copyProfileUrl() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/${encodeURIComponent(username)}`,
      );
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 1800);
    } catch {
      setError("Could not copy the profile link. Please copy it manually.");
    }
  }

  async function saveProfile(changes: CreatorProfileUpdate) {
    if (!profile) return;

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await updateCreatorProfile(changes);
      if (result.data.username && result.data.username !== username) {
        router.replace(`/dashboard/${encodeURIComponent(result.data.username)}`);
      }
      setProfile({ ...profile, ...result.data });
      setNotice("Your profile has been updated.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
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
        <div className="flex items-center gap-3 text-sm text-neutral-500">
          <LoaderCircle className="size-5 animate-spin" />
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
            <h1 className="text-xl font-semibold text-neutral-950">
              We couldn&apos;t load your dashboard
            </h1>
            <p className="mt-3 text-sm leading-6 text-neutral-500">
              {error || "Please log in and try again."}
            </p>
            <Button className="mt-6 bg-neutral-950 text-white hover:bg-neutral-800" onClick={() => router.replace("/login")}>
              Go to login
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const title =
    section === "home"
      ? "Home"
      : section === "analytics"
        ? "Analytics"
        : "Settings";

  return (
    <main className="min-h-screen bg-[#f7f7f8] text-neutral-950">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[270px] flex-col border-r border-neutral-200 bg-white px-4 pb-4 pt-8 lg:flex">
        <Link
          href="/"
          className="mb-10 flex items-center gap-2.5 px-2"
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
              onClick={() => {
                setSection(id);
                setError("");
                setNotice("");
              }}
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
            {isCopied ? <Check /> : <ExternalLink />}
            {isCopied ? "Link copied" : "Copy public link"}
            <ArrowUpRight className="ml-auto size-4" />
          </Button>
          <Button
            variant="ghost"
            className="h-11 w-full justify-start gap-3 px-3 text-sm font-medium text-slate-600 hover:bg-neutral-50 hover:text-neutral-950"
            onClick={() => void signOut()}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <LogOut />
            )}
            {isLoggingOut ? "Logging out..." : "Log out"}
          </Button>
          <div className="mt-3 flex items-center gap-3 border-t border-neutral-200 px-2 pt-4">
            <ProfileAvatar profile={profile} className="size-10 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{profile.fullName}</p>
              <p className="truncate text-xs text-neutral-500">@{profile.username}</p>
            </div>
            <ChevronRight className="size-4 text-neutral-400" />
          </div>
        </div>
      </aside>

      <div className="lg:pl-[270px]">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/95 px-5 backdrop-blur sm:px-8 lg:px-10">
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
        </header>

        <div className={`mx-auto w-full px-4 pb-10 pt-7 sm:px-8 sm:pt-10 lg:px-10 ${section === "analytics" ? "max-w-[1180px]" : "max-w-[1120px]"}`}>
          <nav
            className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-neutral-200 bg-white p-1 lg:hidden"
            aria-label="Dashboard navigation"
          >
            {navigation.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={section === id ? "page" : undefined}
                onClick={() => {
                  setSection(id);
                  setError("");
                  setNotice("");
                }}
                className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-xs font-medium ${
                  section === id
                    ? "bg-neutral-100 text-neutral-950"
                    : "text-neutral-500 hover:bg-neutral-50"
                }`}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={isLoggingOut}
              aria-label="Log out"
              className="grid size-10 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-50"
            >
              <LogOut className="size-4" />
            </button>
          </nav>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <Check className="size-4" />
              {notice}
            </div>
          )}

          {section === "home" && (
            <div className="space-y-5 sm:space-y-8">
              <Card className="gap-0 rounded-3xl border border-neutral-200/80 bg-white py-0 shadow-sm ring-0">
                <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex min-w-0 items-center gap-4">
                    <ProfileAvatar profile={profile} className="size-14 text-lg ring-2 ring-neutral-200 sm:size-[62px]" />
                    <div className="min-w-0">
                      <h1 className="break-words text-xl font-bold tracking-tight sm:text-[22px]">
                        Hi, {profile.fullName}
                      </h1>
                      <p className="mt-1 break-all text-sm text-neutral-500">
                        {publicUrl}
                      </p>
                    </div>
                  </div>
                  <Button
                    className="h-11 w-fit shrink-0 gap-2 rounded-full bg-neutral-950 px-6 font-semibold text-white shadow-md hover:bg-neutral-800"
                    onClick={() => void copyProfileUrl()}
                  >
                    {isCopied ? <Check /> : <ExternalLink />}
                    {isCopied ? "Copied" : "Share page"}
                  </Button>
                </CardContent>
              </Card>

              <Card className="gap-0 rounded-3xl border border-neutral-200/80 bg-white py-0 shadow-sm ring-0">
                <CardHeader className="px-5 pb-0 pt-5 sm:px-8 sm:pt-8">
                  <CardTitle className="text-xl font-bold tracking-tight sm:text-2xl">
                    Earnings
                  </CardTitle>
                  {earnings?.mockCheckoutEnabled && (
                    <p className="text-xs text-neutral-500">Total includes simulated support. Test payments do not affect withdrawable balances.</p>
                  )}
                </CardHeader>
                <CardContent className="px-5 pb-5 pt-4 sm:px-8 sm:pb-8 sm:pt-5">
                  {earningsUnavailable && (
                    <p role="status" className="mb-3 text-sm text-neutral-500">Earnings are temporarily unavailable.</p>
                  )}
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                      Local
                    </span>
                    <span className="rounded border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">
                      BDT
                    </span>
                  </div>
                  <p className="flex flex-wrap items-baseline gap-x-1.5 break-all text-5xl font-bold leading-none tracking-tight tabular-nums sm:text-[54px]">
                    <span className="text-3xl text-neutral-400 sm:text-4xl">৳</span>
                    <span>
                      {formatAmount(earnings?.totalEarned, "BDT").replace(
                        /^(?:BDT|৳)\s*/,
                        "",
                      )}
                    </span>
                  </p>

                  <div className="mt-6 grid gap-3 rounded-2xl border border-neutral-200 bg-neutral-100/75 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#ffdf00] text-lg font-black text-neutral-950">
                        P
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          Make your Poysha page yours
                        </p>
                        <p className="mt-1 text-xs leading-5 text-neutral-500">
                          Add a profile photo and bio so supporters know who they&apos;re cheering for.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      className="h-10 w-fit gap-2 rounded-xl border-neutral-200 bg-white px-4"
                      onClick={() => setSection("settings")}
                    >
                      Edit profile
                      <ChevronRight />
                    </Button>
                  </div>

                  <div className="mt-5 grid grid-cols-3 divide-x divide-neutral-200 rounded-xl border border-neutral-200 sm:max-w-lg">
                    <div className="min-w-0 px-2.5 py-2 sm:px-4">
                      <p className="text-xs text-neutral-500">Available</p>
                      <p className="mt-1 break-all text-sm font-semibold tabular-nums sm:text-base">
                        {formatAmount(earnings?.availableAmount)}
                      </p>
                    </div>
                    <div className="min-w-0 px-2.5 py-2 sm:px-4">
                      <p className="text-xs text-neutral-500">Pending</p>
                      <p className="mt-1 break-all text-sm font-semibold tabular-nums sm:text-base">
                        {formatAmount(earnings?.pendingAmount)}
                      </p>
                    </div>
                    <div className="min-w-0 px-2.5 py-2 sm:px-4">
                      <p className="text-xs text-neutral-500">Paid</p>
                      <p className="mt-1 break-all text-sm font-semibold tabular-nums sm:text-base">
                        {formatAmount(earnings?.paidAmount)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="gap-0 rounded-3xl border border-neutral-200/80 bg-white py-0 shadow-sm ring-0">
                <CardContent className="flex min-h-[260px] flex-col items-center justify-center px-6 py-10 text-center sm:min-h-[300px]">
                  <span className="grid size-16 place-items-center rounded-full bg-neutral-100 text-neutral-400">
                    <Heart className="size-5" strokeWidth={1.7} />
                  </span>
                  <h2 className="mt-5 text-lg font-bold tracking-tight">
                    {earnings?.supporters
                      ? `${earnings.supporters} ${earnings.supporters === 1 ? "supporter" : "supporters"}`
                      : "No supporters yet"}
                  </h2>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                    {earnings?.supporters
                      ? "Share your page to reach more supporters."
                      : "Your supporters will appear here when someone backs your work."}
                  </p>
                  <Button
                    variant="outline"
                    className="mt-4 gap-2 rounded-full border-neutral-200 px-4"
                    onClick={() => void copyProfileUrl()}
                  >
                    {isCopied ? <Check /> : <Copy />}
                    {isCopied ? "Page link copied" : "Copy page link"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}

          {section === "analytics" && <CreatorAnalytics key={profile.username} />}

          {section === "settings" && (
            <div>
              <SectionHeading
                eyebrow="Your creator space"
                title="Settings"
                description="Update what supporters see on your creator page."
              />
              <CreatorProfileSettings
                key={profile.id}
                profile={profile}
                publicUrl={publicUrl}
                isCopied={isCopied}
                isSaving={isSaving}
                onCopy={() => void copyProfileUrl()}
                onSave={saveProfile}
              />
            </div>
          )}

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5 text-xs text-neutral-400">
            <span>Made for creators, with care.</span>
            <span>Poysha · Bangladesh</span>
          </footer>
        </div>
      </div>
    </main>
  );
}
