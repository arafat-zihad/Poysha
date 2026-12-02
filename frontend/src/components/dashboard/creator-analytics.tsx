"use client";

import { Link2, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getCreatorAnalytics,
  type AnalyticsComparison,
  type AnalyticsRow,
  type CreatorDashboardAnalytics as AnalyticsData,
} from "@/src/lib/api";

const numberFormat = new Intl.NumberFormat("en-BD");
const percentFormat = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "Asia/Dhaka",
});
const countryNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const cardStyle = "min-w-0 gap-0 rounded-2xl bg-white py-0 text-slate-900 shadow-sm ring-1 ring-slate-200";
const chartPlaceholder = "mt-7 h-[168px] sm:h-[216px]";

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
          <h2 className="text-base font-bold tracking-tight">{title}</h2>
          {actions}
        </div>
      ) : <h2 className="text-base font-bold tracking-tight">{title}</h2>}
      <p className="mt-1 text-sm text-slate-600">{description}</p>
    </header>
  );
}

function Metric({ value, label }: { value: number | null | undefined; label: ReactNode }) {
  return (
    <div>
      {value === undefined ? <Skeleton className="h-8 w-10" /> : (
        <p className="text-2xl font-bold leading-8 tabular-nums">{value === null ? "—" : numberFormat.format(value)}</p>
      )}
      <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">{label}</div>
    </div>
  );
}

function ViewsChart({ points }: { points: AnalyticsData["series"] | undefined }) {
  const gradientId = useId();
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [focusedDay, setFocusedDay] = useState<number | null>(null);
  const [tappedDay, setTappedDay] = useState<number | null>(null);
  if (points === undefined) return <Skeleton className={chartPlaceholder} />;
  if (points === null) return <div className={`grid place-items-center ${chartPlaceholder}`}><Empty unavailable>Chart unavailable.</Empty></div>;
  if (points.every(({ views }) => views === 0)) {
    return <div className={`grid place-items-center ${chartPlaceholder}`}><Empty>No data yet. Views will appear here as people visit your page.</Empty></div>;
  }

  const peak = Math.max(...points.map(({ views }) => views));
  const coordinates = points.map(({ views }, index) => ({
    x: (index / Math.max(points.length - 1, 1)) * 100,
    y: (1 - views / peak) * 100,
  }));
  const line = coordinates.map(({ x, y }) => `${x},${y}`).join(" ");
  const labels = coordinates.map(({ x, y }, index) => ({
    x, y,
    date: dateFormat.format(points[index].start),
    views: points[index].views,
  }));
  const activeDay = hoveredDay ?? focusedDay ?? tappedDay;
  const active = activeDay === null ? undefined : labels[activeDay];

  return (
    <figure className="mt-7">
      <figcaption className="sr-only">Daily page views over the last seven days</figcaption>
      <div className="relative h-36 sm:h-48">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="border-t border-dashed border-slate-100" />)}
        </div>
        <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={gradientId} x2="0" y2="1">
              <stop stopColor="#52525b" stopOpacity=".16" />
              <stop offset="1" stopColor="#52525b" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${line} 100,100`} fill={`url(#${gradientId})`} />
          <polyline points={line} fill="none" stroke="#52525b" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {active && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 border-l border-dashed border-zinc-600"
            style={{ left: `${active.x}%` }} />
        )}
        {labels.map(({ x, y, date }) => (
          <span key={date} aria-hidden="true"
            className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-500/70"
            style={{ left: `${x}%`, top: `${y}%` }} />
        ))}
        <div className="absolute inset-0 flex" onPointerLeave={() => setHoveredDay(null)}>
          {labels.map(({ date, views }, index) => (
            <button
              key={date}
              type="button"
              aria-label={`${date}, ${numberFormat.format(views)} ${views === 1 ? "view" : "views"}`}
              className="min-w-0 flex-1 appearance-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-400 first:flex-[0.5] last:flex-[0.5]"
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHoveredDay(index);
              }}
              onClick={(event) => {
                if (event.detail === 0 || hoveredDay === null) {
                  setTappedDay((day) => day === index ? null : index);
                }
              }}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) setFocusedDay(index);
              }}
              onBlur={() => setFocusedDay(null)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setHoveredDay(null);
                  setFocusedDay(null);
                  setTappedDay(null);
                }
              }}
            />
          ))}
        </div>
        {active && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <span className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-600 ring-2 ring-white"
              style={{ left: `${active.x}%`, top: `${active.y}%` }} />
            <Card className="absolute w-max max-w-full gap-0 rounded-xl border border-slate-100 bg-white px-3 pb-3 pt-2.5 shadow-lg ring-0"
              style={{
                left: active.x > 65 ? undefined : `calc(${active.x}% + 10px)`,
                right: active.x > 65 ? `calc(${100 - active.x}% + 10px)` : undefined,
                top: `clamp(0px, calc(${active.y}% - 90px), calc(100% - 74px))`,
              }}>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{active.date}</p>
              <p className="mt-2 text-sm font-extrabold text-slate-950">Views: {numberFormat.format(active.views)}</p>
            </Card>
          </div>
        )}
      </div>
      <div aria-hidden="true" className="relative mt-2 h-4 text-[10px] font-semibold text-slate-500 sm:text-xs">
        {labels.slice(1).map(({ x, date }, index) => (
          <span key={date} className={`absolute whitespace-nowrap ${index % 2 === 0 && index !== labels.length - 2 ? "hidden sm:block" : ""} -translate-x-1/2 last:-translate-x-full sm:last:-translate-x-1/2`}
            style={{ left: `${x}%` }}>{date}</span>
        ))}
      </div>
    </figure>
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
          <thead className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">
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
      <ReportHeading title="Support activity" description={activity?.includesMockPayments
        ? "Last 7 days, including mock checkout activity."
        : "Views and checkout activity in the last 7 days."} />
      <div className="overflow-x-auto">
        <table aria-label="Support activity" className="w-full min-w-[245px] text-sm">
          <thead className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">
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
const reportSelectStyle = "h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700";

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
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-lg backdrop:bg-slate-900/30">
        <h3 id={dialogTitle} className="text-base font-bold tracking-tight">Create a tracking link</h3>
        <form onSubmit={copyLink} className="mt-4 grid gap-3 text-sm">
          <div className="grid gap-1">
            <label htmlFor={platformField}>Platform</label>
            <select id={platformField} name="platform" className={reportSelectStyle}>
              {Array.from(sharePlatforms, ([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <label className="grid gap-1">Campaign name (optional)
            <Input name="campaign" maxLength={60} />
          </label>
          <p role="status" className="text-slate-600">{copyStatus || (manualLink ? "Copy the address below to share your tracking link." : "")}</p>
          {manualLink && <Input aria-label="Tracking link URL" readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} />}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>Close</Button>
            <Button type="submit">Copy link</Button>
          </div>
        </form>
      </dialog>
    </Card>
  );
}

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AnalyticsData };

export function CreatorAnalytics({ username }: { username: string }) {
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
  const change = data?.change ?? null;
  const TrendIcon = change !== null && change < 0 ? TrendingDown : TrendingUp;

  return (
    <section aria-label="Creator analytics" className="@container grid gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-[34px]">Analytics</h1>
          <p className="mt-2 text-sm text-neutral-600">Page and support activity · Bangladesh time</p>
        </div>
        <Button variant="outline" className="h-10" disabled={state.status === "loading" || isRetrying} onClick={retry}>
          <RefreshCw aria-hidden="true" className={isRetrying ? "animate-spin motion-reduce:animate-none" : undefined} />
          {isRetrying ? "Refreshing…" : state.status === "error" ? "Retry analytics" : "Refresh analytics"}
        </Button>
      </header>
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
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Metric value={data?.totalViews} label="Total views in the last 7 days." />
                {change !== null && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${change < 0 ? "bg-red-100 text-red-700" : change > 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                    {change !== 0 && <TrendIcon aria-label={change < 0 ? "Down" : "Up"} className="size-3.5" />}
                    {Math.abs(change).toFixed(1)}% vs prior 7 days
                  </span>
                )}
              </div>
              <ViewsChart points={data?.series} />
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
              empty={data?.totalViews ? "No country data for these views. Local visits have no public IP address." : undefined}
            />
            <SharePerformance report={data?.sharePerformance} username={username} />
            <Card className={cardStyle}>
              <ReportHeading title="Operating systems" description="Views by visitor operating system." />
              <BreakdownBars rows={data?.systems} />
            </Card>
          </div>
        </>
      )}
    </section>
  );
}
