"use client";

import { Link2, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ViewsChart } from "@/src/components/analytics/views-chart";
import { DashboardSectionHeading } from "./dashboard-section-heading";
import {
  getCreatorAnalytics,
  getCreatorViews,
  type CreatorViews,
  type AnalyticsComparison,
  type AnalyticsRow,
  type CreatorDashboardAnalytics as AnalyticsData,
} from "@/src/lib/api";

const numberFormat = new Intl.NumberFormat("en-BD");
const percentFormat = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const countryNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const cardStyle = "min-w-0 gap-0 rounded-2xl bg-white py-0 text-slate-900 shadow-sm ring-1 ring-slate-200";

function Skeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-slate-100 motion-reduce:animate-none ${className}`} />;
}

function Empty({ unavailable, children }: { unavailable?: boolean; children: ReactNode }) {
  return (
    <p className="px-5 py-4 text-sm text-slate-500">
      {unavailable ? "This report is temporarily unavailable." : children}
    </p>
  );
}

function ReportHeading({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="border-b border-slate-100 px-5 py-5">
      {actions ? (
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          {actions}
        </div>
      ) : <h2 className="text-xl font-bold tracking-tight">{title}</h2>}
      <p className="mt-1 text-sm text-slate-600">{description}</p>
    </header>
  );
}

function Metric({ value, label }: { value: number | null | undefined; label: ReactNode }) {
  return (
    <div>
      {value === undefined ? <Skeleton className="h-8 w-10" /> : (
        <p className="text-[1.75rem] font-bold leading-8 sm:text-[2rem] tabular-nums">{value === null ? "—" : numberFormat.format(value)}</p>
      )}
      <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">{label}</div>
    </div>
  );
}

function countryLabel(key: string) {
  const code = key.toUpperCase();
  const name = /^[A-Z]{2}$/.test(code) ? countryNames.of(code) : undefined;
  if (!name) return key && key !== "(unknown)" ? key : "Unknown";
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="text-base">{String.fromCodePoint(...Array.from(code, (letter) => letter.charCodeAt(0) + 127397))}</span>
      {name}
    </span>
  );
}

function ComparisonCard({ title, description, column, rows, empty = "No data yet." }: {
  title: string;
  description: string;
  column: "Page" | "Country";
  rows: AnalyticsComparison[] | null | undefined;
  empty?: string;
}) {
  return (
    <Card className={cardStyle}>
      <ReportHeading title={title} description={description} />
      <div className="overflow-x-auto">
        <table aria-label={title} className="w-full min-w-[245px] text-sm">
          <thead className="border-b border-slate-100 text-sm font-bold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3 text-left">{column}</th>
              <th scope="col" className="py-3 text-right">Views</th>
              <th scope="col" className="px-5 py-3 text-right">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows === undefined ? (
              <tr><td className="px-5 py-4"><Skeleton className="h-4 w-24" /></td><td><Skeleton className="ml-auto h-4 w-6" /></td><td className="px-5"><Skeleton className="ml-auto h-4 w-10" /></td></tr>
            ) : rows?.length ? rows.map(({ key, views, change }) => (
              <tr key={key}>
                <th scope="row" className="px-5 py-3 text-left font-semibold">
                  {column === "Page" ? <span title={key} className="inline-block whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-1.5">Profile Page</span> : countryLabel(key)}
                </th>
                <td className="py-3 text-right font-semibold tabular-nums">{numberFormat.format(views)}</td>
                <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums text-slate-600">{change === null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}</td>
              </tr>
            )) : (
              <tr><td colSpan={3}><Empty unavailable={rows === null}>{empty}</Empty></td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BreakdownBars({ rows, percentage = false, empty = "No data yet.", formatLabel }: {
  rows: AnalyticsRow[] | null | undefined;
  percentage?: boolean;
  empty?: string;
  formatLabel?: (key: string) => string;
}) {
  if (rows === undefined) return <div className="px-5 py-4"><Skeleton className="h-6 w-full" /></div>;
  if (!rows?.length) return <Empty unavailable={rows === null}>{empty}</Empty>;

  const scale = percentage ? rows.reduce((sum, row) => sum + row.views, 0) : rows[0].views;
  return (
    <ul className="w-full space-y-1 py-1.5">
      {rows.map(({ key, views }) => {
        const label = key === "(unknown)" || !key ? "Unknown" : formatLabel?.(key) ?? key;
        const share = views / scale;
        return (
          <li key={key} className="relative isolate flex min-h-11 items-center justify-between gap-3 px-5 py-2 text-sm">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 -z-10 border-r-2 border-zinc-500 bg-gradient-to-r from-zinc-100/60 to-zinc-300/85"
              style={{ width: `${share * (percentage ? 100 : 75)}%` }} />
            <span className="min-w-0 break-words">{percentage && /^[a-z]+$/.test(label) ? label[0].toUpperCase() + label.slice(1) : label}</span>
            <span className="shrink-0 font-semibold tabular-nums">{percentage ? percentFormat.format(share) : numberFormat.format(views)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function SupportActivity({ data }: { data: AnalyticsData | undefined }) {
  const activity = data?.supportActivity;
  const counts = [data?.totalViews, activity?.checkoutsStarted ?? null, activity?.paymentsCompleted ?? null];

  return (
    <Card className={cardStyle}>
      <ReportHeading title="Support activity" description="Views and checkout activity in the last 7 days." />
      <div className="overflow-x-auto">
        <table aria-label="Support activity" className="w-full min-w-[245px] text-sm">
          <thead className="border-b border-slate-100 text-sm font-bold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3 text-left">Profile views</th>
              <th scope="col" className="py-3 text-right">Checkouts started</th>
              <th scope="col" className="px-5 py-3 text-right">Payments completed</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {counts.map((value, index) => (
                <td key={index} className={`py-3 font-semibold tabular-nums ${index === 0 ? "px-5" : index === 1 ? "text-right" : "px-5 text-right"}`}>
                  {!data ? <Skeleton className={`h-5 w-8 ${index ? "ml-auto" : ""}`} />
                    : value == null ? <span aria-label="Unavailable">—</span> : numberFormat.format(value)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const sharePlatforms = new Map([["facebook", "Facebook"], ["youtube", "YouTube"], ["instagram", "Instagram"]]);
const reportSelectStyle = "h-9 rounded-md border border-slate-200 bg-white px-2 text-base text-slate-700";

function SharePerformance({ report, username }: { report: AnalyticsData["sharePerformance"] | undefined; username: string }) {
  const [group, setGroup] = useState<"sources" | "campaigns">("sources");
  const [copyStatus, setCopyStatus] = useState("");
  const [manualLink, setManualLink] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useId();
  const platformField = useId();
  const rows = report === undefined ? undefined : report[group];

  async function copyLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setCopyStatus("");
    setManualLink("");
    const link = new URL(`/${encodeURIComponent(username)}`, window.location.origin);
    link.searchParams.set("utm_source", String(fields.get("platform")));
    link.searchParams.set("utm_medium", "social");
    const campaign = String(fields.get("campaign")).trim();
    if (campaign) link.searchParams.set("utm_campaign", campaign);
    try {
      await navigator.clipboard.writeText(link.href);
      setCopyStatus("Tracking link copied.");
    } catch {
      setManualLink(link.href);
    }
  }

  return (
    <Card className={cardStyle}>
      <ReportHeading title="Share performance" description="Views from tracked links in the last 7 days." actions={
        <Button type="button" size="sm" variant="outline" className="my-1 h-9"
          onClick={() => { setCopyStatus(""); setManualLink(""); dialog.current?.showModal(); }}>
          <Link2 aria-hidden="true" /> Create tracking link
        </Button>
      } />
      <div>
        <div className="flex items-center justify-between gap-3 px-5 pt-3 text-sm text-slate-600">
          <label htmlFor={`${platformField}-group`}>Group by</label>
          <select id={`${platformField}-group`} className={reportSelectStyle} value={group}
            onChange={(event) => setGroup(event.target.value === "campaigns" ? "campaigns" : "sources")}>
            <option value="sources">Platform</option>
            <option value="campaigns">Campaign</option>
          </select>
        </div>
        <BreakdownBars rows={rows} formatLabel={group === "sources" ? (key) => sharePlatforms.get(key) ?? key : undefined}
          empty="Share a tracking link to see views here." />
      </div>
      <dialog ref={dialog} aria-labelledby={dialogTitle}
        className="panel-enter m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-lg backdrop:bg-slate-900/30">
        <h3 id={dialogTitle} className="text-xl font-bold tracking-tight">Create a tracking link</h3>
        <form onSubmit={copyLink} className="mt-4 grid gap-3 text-sm">
          <div className="grid gap-1">
            <label htmlFor={platformField}>Platform</label>
            <select id={platformField} name="platform" className={reportSelectStyle}>
              {Array.from(sharePlatforms, ([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <label className="grid gap-1">Campaign name (optional)
            <Input className="md:text-base" name="campaign" maxLength={60} />
          </label>
          <p role="status" className="text-slate-600">{copyStatus ? <span className="interaction-feedback inline-block">{copyStatus}</span> : manualLink ? "Copy the address below to share your tracking link." : ""}</p>
          {manualLink && <Input className="md:text-base" aria-label="Tracking link URL" readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} />}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>Close</Button>
            <Button type="submit" className="text-base">Copy link</Button>
          </div>
        </form>
      </dialog>
    </Card>
  );
}

function CreatorViewsChart({ days, data }: { days: number; data?: CreatorViews }) {
  const change = data?.change ?? null;
  const TrendIcon = change !== null && change < 0 ? TrendingDown : TrendingUp;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Metric value={data?.totalViews} label={`Total views in the last ${days} days.`} />
        {change !== null && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${change < 0 ? "bg-red-100 text-red-700" : change > 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
            {change !== 0 && <TrendIcon aria-label={change < 0 ? "Down" : "Up"} className="size-3.5" />}
            {Math.abs(change).toFixed(1)}% vs prior {days} days
          </span>
        )}
      </div>
      <ViewsChart points={data?.series} days={days} className="mt-7"
        emptyMessage="No data yet. Views will appear here as people visit your page." />
    </>
  );
}

function RangedCreatorViews({ days }: { days: number }) {
  const [data, setData] = useState<CreatorViews>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getCreatorViews(days, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setData(data);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : "Could not load views.");
        }
      });
    return () => controller.abort();
  }, [days]);

  return (
    <>
      <p role="status" className={error ? "py-4 text-sm text-slate-600" : "sr-only"}>
        {error || (data ? `Views for the last ${days} days loaded.` : `Loading views for the last ${days} days…`)}
      </p>
      {!error && <CreatorViewsChart days={days} data={data} />}
    </>
  );
}

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AnalyticsData };

export function CreatorAnalytics({ username }: { username: string }) {
  const [days, setDays] = useState(7);
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  const [refreshError, setRefreshError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getCreatorAnalytics(controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : "Could not load your analytics.";
          setRefreshError(message);
          setState((current) => current.status === "ready" ? current : { status: "error", message });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRetrying(false);
      });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    if (state.status === "error") setState({ status: "loading" });
    setRefreshError("");
    setIsRetrying(true);
    setAttempt((value) => value + 1);
  }

  const data = state.status === "ready" ? state.data : undefined;

  return (
    <section aria-label="Creator analytics" className="@container grid gap-5 sm:gap-6">
      <DashboardSectionHeading
        title="Analytics"
        description="Page and support activity · Bangladesh time"
        action={
          <Button variant="outline" className="h-10" disabled={state.status === "loading" || isRetrying} onClick={retry}>
            <RefreshCw aria-hidden="true" className={isRetrying ? "motion-safe:animate-spin" : undefined} />
            {isRetrying ? "Refreshing…" : state.status === "error" ? "Retry analytics" : "Refresh analytics"}
          </Button>
        }
      />
      <div role="status" className={state.status === "error" || refreshError || data?.partial || data?.supportActivity === null
        ? "rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-700"
        : "sr-only"}>
        {state.status === "error" ? state.message
          : refreshError ? `Showing the last loaded reports. ${refreshError}`
          : data?.partial || data?.supportActivity === null ? "Some reports couldn’t load. The available reports are shown below."
          : state.status === "loading" ? "Loading analytics…"
          : isRetrying ? "Refreshing analytics…" : "Analytics loaded."}
      </div>
      {state.status !== "error" && (
        <>
          <div className="grid gap-4 @min-[640px]:grid-cols-[minmax(0,3.125fr)_minmax(0,1fr)]">
            <Card className="landing-metal-rim min-w-0 gap-0 rounded-2xl px-5 pb-4 pt-5 text-slate-900 shadow-sm ring-0">
              <div role="group" aria-label="Views date range"
                className="mb-4 flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-neutral-200 bg-white p-1">
                {[7, 30, 90].map((range) => (
                  <Button key={range} type="button" variant="ghost" size="sm" aria-pressed={days === range}
                    className="h-9 px-2 text-sm text-zinc-600 aria-pressed:border-zinc-300 aria-pressed:bg-[#eef0f3] aria-pressed:font-bold aria-pressed:text-(--ink)"
                    onClick={() => setDays(range)}>Last {range} days</Button>
                ))}
              </div>
              {days === 7 ? <CreatorViewsChart days={days} data={data} /> : (
                <RangedCreatorViews key={`${days}:${attempt}`} days={days} />
              )}
            </Card>
            <Card className={cardStyle}>
              <header className="border-b border-slate-100 px-5 py-5">
                <Metric value={data?.todayViews} label={<><span aria-hidden="true" className="size-2 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />views today</>} />
              </header>
              <div className="flex flex-1 items-center">
                <h2 className="sr-only">Views by device in the last 7 days</h2>
                <BreakdownBars rows={data?.devices} percentage />
              </div>
            </Card>
          </div>
          <div className="grid gap-4 @min-[580px]:grid-cols-2">
            <SupportActivity data={data} />
            <ComparisonCard
              title="Top countries"
              description="Views by country in the last 7 days."
              column="Country"
              rows={data?.countries}
              empty={data?.totalViews ? "Chokh couldn’t determine a country for the views in this period." : undefined}
            />
            <SharePerformance report={data?.sharePerformance} username={username} />
            <Card className={cardStyle}>
              <ReportHeading title="Operating systems" description="Views by visitor operating system in the last 7 days." />
              <BreakdownBars rows={data?.systems} />
            </Card>
          </div>
        </>
      )}
    </section>
  );
}
