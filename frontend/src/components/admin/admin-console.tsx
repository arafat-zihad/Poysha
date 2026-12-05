"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowLeft, ArrowRight, ChartNoAxesCombined, ChevronRight, CircleAlert, ClipboardList, CreditCard,
  Database, Download, Globe, KeyRound, Link2, LogOut, Monitor, ReceiptText, Search, Server, Settings2,
  Shield, ShieldCheck, Upload, UserRoundX, Users, Wallet, type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ViewsChart } from "@/src/components/analytics/views-chart";
import { AuthHeader } from "@/src/components/auth/auth-header";
import { ApiError, request, type CreatorAnalytics } from "@/src/lib/api";
import { preparePhoto } from "@/src/lib/profile-photo";
import { normalizeUsername } from "@/src/lib/validations";
import { confirmWithdrawal, withdrawalCurrency, withdrawalMethods, type OwnerWithdrawal } from "@/src/lib/withdrawals";
import {
  changeCreatorStatus, getFinanceCsv, readAdmin, revokeCreatorSessions, signInOwner, signOutOwner, updateManagedCreator, updatePlatformControls,
  type AdminCreator, type AdminEvent, type AdminOverview, type AdminPage, type FinancialPage, type FinancialRecord,
  type AuditEvent, type CreatorDetail, type CreatorTimelineEvent, type Owner, type PaymentFinding, type PlatformControls,
  type EditableCreatorProfile, type RecoveryHistory, type ServiceCheck, type SystemHealth,
} from "@/src/lib/admin-api";

const navigation = [
  { label: "Overview", href: "/admin", Icon: ChartNoAxesCombined },
  { label: "Creators", href: "/admin/creators", Icon: Users },
  { label: "Finance", href: "/admin/finance", Icon: CreditCard },
  { label: "Withdrawals", href: "/admin/withdrawals", Icon: Wallet },
  { label: "Platform controls", href: "/admin/platform", Icon: Settings2 },
  { label: "System health", href: "/admin/system", Icon: Activity },
  { label: "Audit log", href: "/admin/audit", Icon: ClipboardList },
] as const;
export type Section = typeof navigation[number]["label"];
const sectionDescriptions: Record<Section, string> = {
  Overview: "Track creator accounts, earnings, and site traffic.",
  Creators: "Find creator accounts and review their activity, earnings, and access.",
  Finance: "Review payments, recorded earnings, and reconciliation findings.",
  Withdrawals: "Review payout requests and see completed withdrawals.",
  "Platform controls": "Manage registrations, support checkout, and maintenance mode.",
  "System health": "Check service availability, database backups, and restore history.",
  "Audit log": "Review administrative actions and the reasons behind them.",
};
const integer = new Intl.NumberFormat("en-BD");
const timestamp = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const overviewMoney = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", currencyDisplay: "narrowSymbol" });
const regionNames = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
const panelStyle = "landing-metal-rim dashboard-metal-subtle min-w-0 gap-4 rounded-3xl py-5 shadow-sm ring-0 sm:gap-5 sm:py-6";
const outlined = "h-9 rounded-full border-neutral-200 bg-white px-3 text-neutral-800 hover:bg-neutral-50";
const primary = "landing-metal-rim dashboard-metal-action h-9 rounded-full px-4 font-semibold";
const selectField = "admin-select h-9 text-sm";

function displayDate(value: string) {
  return timestamp.format(new Date(value));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function useAdminData<T>(path: string, refreshMs?: number) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  const key = `${version}:${path}`;
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      const signal = refreshMs ? AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) : controller.signal;
      try {
        const { data } = await readAdmin<T>(path, signal);
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: errorMessage(error) });
      } finally {
        if (refreshMs && !controller.signal.aborted) timer = setTimeout(load, refreshMs);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [key, path, refreshMs]);
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    retry: () => setVersion((value) => value + 1),
  };
}

function Panel({ title, icon: Icon, action, children }: { title: string; icon?: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className={panelStyle}>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
        <CardTitle className="flex min-w-0 items-center gap-2.5 text-base font-bold tracking-tight sm:text-lg">
          {Icon && <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-700"><Icon className="size-4" aria-hidden="true" /></span>}
          <h2 className="min-w-0 break-words">{title}</h2>
        </CardTitle>
        {action}
      </CardHeader>
      <CardContent className="min-w-0 px-4 sm:px-6">{children}</CardContent>
    </Card>
  );
}

function LoadState({ error, retry }: { error?: string; retry: () => void }) {
  return error ? (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-800">
      <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">{error}</span><Button variant="outline" className={outlined} onClick={retry}>Retry</Button>
    </div>
  ) : <div role="status" className="grid gap-2 motion-safe:animate-pulse">
    <span className="sr-only">Loading…</span>
    <span className="h-3 w-1/3 max-w-48 rounded-full bg-neutral-200" />
    <span className="h-3 w-2/3 max-w-xs rounded-full bg-neutral-100" />
  </div>;
}

function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-10 text-center">
      <span className="mb-3 grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-700"><Icon className="size-5" aria-hidden="true" /></span>
      <p className="text-sm font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm leading-relaxed text-(--muted)">{children}</p>}
    </div>
  );
}

function SectionHeading({ section }: { section: Section }) {
  return (
    <div className="min-w-0">
      <h1 id="owner-section-title" className="text-3xl font-bold tracking-tight sm:text-[34px]">{section}</h1>
      <p className="mt-2 text-sm leading-relaxed text-(--muted)">{sectionDescriptions[section]}</p>
    </div>
  );
}

function Metric({ label, value, icon: Icon, detail }: { label: string; value: string; icon: LucideIcon; detail?: string }) {
  return (
    <Card className="landing-metal-rim dashboard-metal-subtle min-w-0 gap-3 rounded-2xl py-4 shadow-sm ring-0 sm:py-5">
      <CardHeader className="flex items-center gap-2.5 px-4 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-(--yellow-soft) text-(--ink)"><Icon className="size-4" aria-hidden="true" /></span>
        <CardTitle className="min-w-0 text-sm font-semibold leading-snug text-(--muted)">{label}</CardTitle>
      </CardHeader>
      <CardContent className="px-4 sm:min-h-14 sm:px-5">
        <p className="wrap-anywhere text-xl font-bold tracking-tight tabular-nums sm:text-2xl xl:text-[1.75rem]">{value}</p>
        {detail && <p className="mt-1 text-xs text-(--muted)">{detail}</p>}
      </CardContent>
    </Card>
  );
}

function DateRange({ days, onChange, label }: { days: number; onChange: (days: number) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="admin-segments admin-date-range">
      {[7, 30, 90].map((range) => (
        <Button key={range} type="button" variant="ghost" size="sm"
          aria-pressed={days === range} onClick={() => onChange(range)}>Last {range} days</Button>
      ))}
    </div>
  );
}

function Traffic({ path, overviewDays }: { path: string; overviewDays?: number }) {
  const [trafficDays, setTrafficDays] = useState(7);
  const days = overviewDays ?? trafficDays;
  const { data, error, retry } = useAdminData<CreatorAnalytics>(`${path}?days=${days}`);
  const groups = data ? [
    { label: "Pages", rows: data.pages, Icon: ReceiptText },
    { label: "Countries", rows: data.countries, Icon: Globe },
    { label: "Referrers", rows: data.referrers, Icon: Link2 },
    { label: "Devices", rows: data.devices, Icon: Monitor },
    { label: "Operating systems", rows: data.systems, Icon: Server },
  ] : [];
  return (
    <Panel title="Chokh traffic" icon={ChartNoAxesCombined} action={overviewDays === undefined &&
      <DateRange days={days} onChange={setTrafficDays} label="Traffic date range" />
    }>
      {!data ? <div className="grid gap-4">
        <LoadState error={error} retry={retry} />
        {!error && <ViewsChart points={undefined} days={days} />}
      </div> : (
        <div className="grid gap-5">
          {data.partial && <LoadState error="Some traffic reports are unavailable." retry={retry} />}
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3 border-b border-neutral-200 pb-4">
            <p className="grid gap-1 text-sm text-(--muted)">
              <strong className="text-3xl leading-none tracking-tight tabular-nums text-(--ink)">{data.totalViews === null ? "—" : integer.format(data.totalViews)}</strong>
              Pageviews
            </p>
            <p className="grid gap-1 text-sm text-(--muted)">
              <strong className="text-xl leading-none tabular-nums text-(--ink)">{data.todayViews === null ? "—" : integer.format(data.todayViews)}</strong>
              Views today
            </p>
          </div>
          <ViewsChart points={data.series} days={days} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(({ label, rows, Icon }) => (
              <div key={label} className="min-w-0 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm">
                <h3 className="flex items-center gap-2 font-semibold"><Icon aria-hidden="true" className="size-4 text-neutral-600" />{label}</h3>
                {rows?.length ? <ul className="mt-2 grid gap-1.5">
                  {rows.map(({ key, views }) => {
                    const name = label === "Countries" && /^[A-Za-z]{2}$/.test(key) ? regionNames.of(key.toUpperCase()) ?? key : key;
                    return <li className="flex justify-between gap-3 text-neutral-600" key={key}><span className="min-w-0 break-all">{name || "Unknown"}</span><span className="shrink-0 tabular-nums">{views}</span></li>;
                  })}
                </ul> : <p className="mt-2 text-neutral-500">{rows === null ? "Report unavailable." : "No data yet."}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

function Overview() {
  const [days, setDays] = useState(7);
  const { data, error, retry } = useAdminData<AdminOverview>(`/overview?days=${days}`, 15_000);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading section="Overview" />
        <DateRange days={days} onChange={setDays} label="Overview date range" />
      </div>
      {data ? (
        <div className="grid gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4 xl:gap-4">
          <Metric label="Creator accounts" icon={Users} value={integer.format(data.creators)} />
          <Metric label="Suspended creators" icon={UserRoundX} value={integer.format(data.suspended)} />
          <Metric label="Support received" icon={Wallet} value={overviewMoney.format(data.creatorEarnings as `${number}`)}
            detail="Completed support payments" />
          <Metric label="Poysha’s withdrawal earnings" icon={CreditCard}
            value={overviewMoney.format(data.poyshaEarnings as `${number}`)}
            detail="Fees collected on paid withdrawals" />
        </div>
      ) : <div className={`${panelStyle} px-4 sm:px-6`}><LoadState error={error} retry={retry} /></div>}
      {!!data && Number(data.legacySupportFees) > 0 && <p className="text-xs text-(--muted)">
        Historical support fees totaled {withdrawalCurrency(data.legacySupportFees)} in this period.
      </p>}
      <Traffic path="/traffic" overviewDays={days} />
    </>
  );
}

function Status({ status }: { status: AdminCreator["status"] }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${status === "active" ? "bg-emerald-50 text-emerald-800" : "bg-amber-100 text-amber-950"}`}>
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{status}
  </span>;
}

type CreatorFilters = { search: string; status: string; before: number | null };

function readCreatorFilters(params: Pick<URLSearchParams, "get">): CreatorFilters {
  const status = params.get("status");
  const cursor = params.get("before") ?? "";
  const before = Number(cursor);
  return {
    search: params.get("q")?.trim().slice(0, 100) ?? "",
    status: status === "active" || status === "suspended" ? status : "",
    before: /^\d+$/.test(cursor) && Number.isSafeInteger(before) && before > 0 ? before : null,
  };
}

function creatorFilterQuery({ search, status, before }: CreatorFilters) {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  if (before !== null) params.set("before", String(before));
  return params.size ? `?${params}` : "";
}

function Creators() {
  const filters = readCreatorFilters(useSearchParams());
  const { search, status, before } = filters;
  const query = creatorFilterQuery(filters);
  const { data, error, retry } = useAdminData<AdminPage<AdminCreator>>(`/creators${query}`);

  function apply(next: CreatorFilters) {
    const nextQuery = creatorFilterQuery(next);
    if (nextQuery !== query) window.history.pushState(null, "", `/admin/creators${nextQuery}`);
  }

  return (
    <Panel title="Find a creator" icon={Users}>
      <form className="mb-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        apply({ search: String(fields.get("q") ?? "").trim().slice(0, 100), status, before: null });
      }}>
        <div className="relative w-full sm:max-w-xs">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500" />
          <Input key={search} name="q" aria-label="Search creators" placeholder="Name, username or email"
            defaultValue={search} maxLength={100} className="h-9 pl-9" />
        </div>
        <select aria-label="Account status" className={selectField}
          value={status} onChange={(event) => apply({ search, status: event.target.value, before: null })}>
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        <Button type="submit" className={primary}>Search</Button>
      </form>
      {!data ? <LoadState error={error} retry={retry} /> : data.rows.length ? (
        <div className="w-full min-w-0 overflow-x-auto rounded-xl border border-neutral-200" role="region" aria-label="Creator results">
          <table role="table" className="block w-full text-left text-sm sm:table">
            <thead className="sr-only bg-neutral-50 text-xs font-semibold text-(--muted) sm:not-sr-only sm:table-header-group">
              <tr><th scope="col" className="px-4 py-3">Creator</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Joined</th><th scope="col" className="px-4 py-3"><span className="sr-only">Open profile</span></th></tr>
            </thead>
            <tbody className="block divide-y divide-neutral-100 sm:table-row-group">
              {data.rows.map((creator) => (
                <tr key={creator.id} className="grid grid-cols-[minmax(0,1fr)_auto] px-3 py-3 hover:bg-neutral-50 sm:table-row sm:p-0">
                  <th scope="row" className="min-w-0 pr-2 sm:px-4 sm:py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <AdminCreatorAvatar creator={creator} size={36} className="size-9 bg-(--yellow-soft) text-xs text-(--ink)" />
                      <div className="min-w-0">
                        <Link href={`/admin/creators/${creator.id}${query}`} className="font-semibold text-neutral-950 hover:underline">{creator.fullName}</Link>
                        <span className="block break-all text-xs font-normal text-neutral-500">@{creator.username} · {creator.email}</span>
                      </div>
                    </div>
                  </th>
                  <td className="self-center sm:px-4 sm:py-3"><Status status={creator.status} /></td>
                  <td className="self-center pt-2 text-xs text-neutral-600 sm:whitespace-nowrap sm:px-4 sm:py-3"><span className="mr-1 sm:hidden">Joined</span>{displayDate(creator.createdAt)}</td>
                  <td className="pt-2 text-right sm:px-4 sm:py-3"><Link href={`/admin/creators/${creator.id}${query}`} aria-label={`Open ${creator.fullName}`} className="inline-grid size-8 place-items-center rounded-lg border border-neutral-200"><ArrowRight aria-hidden="true" className="size-4" /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState icon={Users} title="No matching creators." />}
      <Pager before={before} next={data?.next} change={(cursor) => apply({ search, status, before: cursor })} />
    </Panel>
  );
}

function Pager<T extends number | string>({ before, next, change }: { before: T | null; next?: T | null; change: (cursor: T | null) => void }) {
  if (before === null && !next) return null;
  return <div className="mt-5 flex flex-wrap justify-end gap-2">
    {before !== null && <Button variant="outline" className={outlined} onClick={() => change(null)}><ArrowLeft aria-hidden="true" /> First page</Button>}
    {next && <Button variant="outline" className={outlined} onClick={() => change(next)}>Next page <ArrowRight aria-hidden="true" /></Button>}
  </div>;
}

const financeKinds = {
  payments: { label: "Payment ledger", statuses: ["pending", "confirmed"], totalLabel: "Confirmed support" },
  earnings: { label: "Recorded earnings", statuses: ["pending", "available", "paid"], totalLabel: "Recorded earnings total" },
  simulations: { label: "Test payments", statuses: ["pending", "completed", "cancelled", "expired"], totalLabel: "Completed test support" },
} as const;

const reviewLabels: Record<string, string> = {
  overdue: "Pending over 30 minutes",
  amount_mismatch: "Amount mismatch",
  currency_mismatch: "Currency mismatch",
  provider_mismatch: "Provider mismatch",
  duplicate_reference: "Duplicate provider reference",
  reference_conflict: "Reference conflicts with confirmed payment",
};

function PaymentFindings({ path }: { path: string }) {
  const [before, setBefore] = useState<string | null>(null);
  const result = useAdminData<AdminPage<PaymentFinding, string>>(`${path}${before ? `?before=${before}` : ""}`);
  return (
    <section className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-4" aria-label="Reconciliation findings">
      <h3 className="mb-2 text-sm font-semibold text-amber-950">Provider observations</h3>
      {result.data ? (
        <ul className="divide-y divide-amber-200 text-sm">
          {result.data.rows.map((finding) => (
            <li key={finding.id} className="grid gap-1 py-2 text-amber-950">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{reviewLabels[finding.code] ?? finding.code}</strong>
                <time dateTime={finding.createdAt} className="text-xs">{displayDate(finding.createdAt)}</time>
              </div>
              <p className="break-words">{finding.currency} {finding.amount} · {finding.provider}</p>
              <p className="break-all font-mono text-xs">{finding.reference}</p>
            </li>
          ))}
        </ul>
      ) : <LoadState {...result} />}
      <Pager before={before} next={result.data?.next} change={setBefore} />
    </section>
  );
}

function TransactionRow({ row, kind, path }: { row: FinancialRecord; kind: keyof typeof financeKinds; path: string }) {
  const [expanded, setExpanded] = useState(false);
  const ledger = kind === "payments";
  const simulated = kind === "simulations";
  const flags = [...(row.overdue ? ["overdue"] : []), ...(row.reviewCodes ?? [])];
  return (
    <li className="border-b border-neutral-100 last:border-0">
      <details className="group" onToggle={(event) => setExpanded(event.currentTarget.open)}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3.5 marker:content-none hover:bg-neutral-50">
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-700"><ReceiptText aria-hidden="true" className="size-4" /></span>
            <div className="min-w-0">
              <p className="break-words font-semibold">{row.creatorName}</p>
              <p className="break-all text-xs text-neutral-500">@{row.username} · {displayDate(row.createdAt)}</p>
              {flags.length > 0 && <p className="mt-1 text-xs font-semibold text-amber-800">Needs review</p>}
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right">
              <p className="font-semibold tabular-nums">{money.format(row.amount as `${number}`)}</p>
              <p className="text-xs capitalize text-neutral-500">{row.status}</p>
            </div>
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg border border-neutral-200 text-neutral-600 motion-safe:transition-transform group-open:rotate-90"><ChevronRight className="size-3.5" /></span>
          </div>
        </summary>
        <dl className="mb-3 grid gap-3 rounded-xl bg-neutral-50 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-neutral-500">Transaction ID</dt><dd className="break-all font-mono text-xs">{row.id}</dd></div>
          <div><dt className="text-xs text-neutral-500">Creator account</dt><dd><Link href={`/admin/creators/${row.creatorId}`} className="break-words font-semibold underline">@{row.username}</Link></dd></div>
          <div><dt className="text-xs text-neutral-500">Created</dt><dd>{displayDate(row.createdAt)}</dd></div>
          {simulated && <div><dt className="text-xs text-neutral-500">Resolved</dt><dd>{row.resolvedAt ? displayDate(row.resolvedAt) : "—"}</dd></div>}
          {simulated && row.expiresAt && <div><dt className="text-xs text-neutral-500">Checkout expiry</dt><dd>{displayDate(row.expiresAt)}</dd></div>}
          {ledger && <>
            <div><dt className="text-xs text-neutral-500">Provider</dt><dd>{row.provider} · {row.currency}</dd></div>
            <div><dt className="text-xs text-neutral-500">Confirmed reference</dt><dd className="break-all font-mono text-xs">{row.providerReference ?? "Awaiting confirmation"}</dd></div>
            {row.resolvedAt && <div><dt className="text-xs text-neutral-500">Confirmation recorded</dt><dd>{displayDate(row.resolvedAt)}</dd></div>}
            {row.status === "pending" && row.reviewAfter && <div><dt className="text-xs text-neutral-500">Review after</dt><dd>{displayDate(row.reviewAfter)}</dd></div>}
            {flags.length > 0 && <div><dt className="text-xs text-neutral-500">Review flags</dt>
              <dd><ul>{flags.map((flag) => <li key={flag}>{reviewLabels[flag] ?? flag}</li>)}</ul></dd></div>}
          </>}
          <div><dt className="text-xs text-neutral-500">Counts toward</dt>
            <dd>{row.contributes ? financeKinds[kind].totalLabel : "No earnings total"}</dd>
          </div>
        </dl>
        {expanded && ledger && !!row.reviewCodes?.length && <PaymentFindings path={`${path}/payments/${row.id}`} />}
      </details>
    </li>
  );
}

function Finance({ path = "/finance" }: { path?: string }) {
  const [kind, setKind] = useState<keyof typeof financeKinds>(path === "/finance" ? "payments" : "earnings");
  const [before, setBefore] = useState<string | null>(null);
  const [filters, setFilters] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const params = new URLSearchParams(filters);
  if (before) params.set("before", before);
  const result = useAdminData<FinancialPage>(`${path}/${kind}?${params}`);
  const totals = result.data?.totals;

  async function download() {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const query = new URLSearchParams(filters);
      query.set("format", "csv");
      const blob = await getFinanceCsv(`${path}/${kind}?${query}`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `poysha-${kind}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setExportError(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  function clearFilters() {
    setFilters("");
    setBefore(null);
    setExportError("");
    setFormVersion((version) => version + 1);
  }

  return (
    <Panel title="Transactions" icon={ReceiptText}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Transaction type" className="admin-segments">
          {(Object.keys(financeKinds) as (keyof typeof financeKinds)[]).map((type) => (
            <Button key={type} variant="ghost" aria-pressed={kind === type}
              onClick={() => { if (kind !== type) { setKind(type); clearFilters(); } }}>
              {financeKinds[type].label}
            </Button>
          ))}
        </div>
        <Button variant="outline" className={outlined} disabled={exporting || !totals?.count} onClick={() => void download()}>
          <Download aria-hidden="true" /> {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>
      <form key={formVersion} className="mb-5 grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2 xl:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          const values = new URLSearchParams();
          new FormData(event.currentTarget).forEach((value, name) => {
            const text = String(value).trim();
            if (text) values.set(name, text);
          });
          setFilters(values.toString());
          setBefore(null);
          setExportError("");
        }}>
        {path === "/finance" && <div className="grid min-w-0 gap-1.5"><Label htmlFor="finance-creator">Creator</Label><Input id="finance-creator" name="creator" maxLength={100} placeholder="Name or username" className="h-9" /></div>}
        <div className="grid min-w-0 gap-1.5"><Label htmlFor="finance-transaction">Transaction ID</Label><Input id="finance-transaction" name="transaction" maxLength={36} placeholder="Exact record ID" className="h-9" /></div>
        <div className="grid gap-1.5"><Label htmlFor="finance-status">Status</Label>
          <select id="finance-status" name="status" className={selectField}>
            <option value="">All statuses</option>
            {financeKinds[kind].statuses.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
          </select>
        </div>
        {kind === "payments" && <>
          <div className="grid min-w-0 gap-1.5"><Label htmlFor="finance-reference">Provider reference</Label><Input id="finance-reference" name="reference" maxLength={128} placeholder="Exact provider reference" className="h-9" /></div>
          <div className="grid gap-1.5"><Label htmlFor="finance-review">Reconciliation</Label>
            <select id="finance-review" name="review" className={selectField}>
              <option value="">All records</option>
              <option value="needs_review">Needs review</option>
              {Object.entries(reviewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </>}
        <div className="grid min-w-0 gap-1.5"><Label htmlFor="finance-from">From (Dhaka time)</Label><Input id="finance-from" name="from" type="date" className="h-9" /></div>
        <div className="grid min-w-0 gap-1.5"><Label htmlFor="finance-to">Through (Dhaka time)</Label><Input id="finance-to" name="to" type="date" className="h-9" /></div>
        <div className="flex flex-wrap items-end gap-2">
          <Button type="submit" className={primary}>Apply filters</Button>
          <Button type="button" variant="ghost" onClick={clearFilters}>Clear</Button>
        </div>
      </form>
      {exportError && <p role="alert" className="mb-3 text-sm text-red-800">{exportError}</p>}
      {totals && <dl aria-label="Totals for matching transactions" className={`mb-5 grid gap-2 ${kind === "payments" ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3"}`}>
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3"><dt className="text-xs text-neutral-500">Matching records</dt><dd className="mt-1 text-lg font-bold tabular-nums">{integer.format(totals.count)}</dd></div>
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3"><dt className="text-xs text-neutral-500">Total amount</dt><dd className="mt-1 break-all text-lg font-bold tabular-nums">{money.format(totals.amount as `${number}`)}</dd></div>
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3"><dt className="text-xs text-neutral-500">{financeKinds[kind].totalLabel}</dt><dd className="mt-1 break-all text-lg font-bold tabular-nums">{money.format(totals.contributed as `${number}`)}</dd></div>
        {kind === "payments" && <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3"><dt className="text-xs text-neutral-500">Needs review</dt><dd className="mt-1 text-lg font-bold tabular-nums">{integer.format(totals.needsReview ?? 0)}</dd></div>}
      </dl>}
      {!result.data ? <LoadState {...result} /> : result.data.rows.length ? (
        <ul>{result.data.rows.map((row) => <TransactionRow key={row.id} row={row} kind={kind} path={path} />)}</ul>
      ) : kind === "payments" && !filters
        ? <EmptyState icon={ReceiptText} title="No payment records yet.">The ledger will populate when a payment gateway is connected.</EmptyState>
        : <EmptyState icon={ReceiptText} title="No transactions match these filters." />}
      <Pager before={before} next={result.data?.next} change={setBefore} />
    </Panel>
  );
}

function WithdrawalApproval({ row, onApproved }: { row: OwnerWithdrawal; onApproved: () => void }) {
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (!row.simulated && !reference.trim())) return;
    setBusy(true);
    setError("");
    try {
      await confirmWithdrawal(row.id, reference.trim());
      onApproved();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={approve} className="grid items-end gap-3 rounded-xl bg-neutral-50 p-3 sm:flex">
    {!row.simulated && <div className="grid flex-1 gap-2">
      <Label htmlFor={`payout-reference-${row.id}`}>Transfer reference</Label>
      <Input id={`payout-reference-${row.id}`} value={reference} required maxLength={100} disabled={busy}
        onChange={event => setReference(event.target.value)} placeholder="Enter after sending the payout" />
    </div>}
    <Button type="submit" className={primary} disabled={busy || (!row.simulated && !reference.trim())}>
      {busy ? "Approving…" : "Approve withdrawal"}
    </Button>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
  </form>;
}

function OwnerWithdrawals() {
  const [status, setStatus] = useState<"pending" | "paid">("pending");
  const [before, setBefore] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const result = useAdminData<AdminPage<OwnerWithdrawal>>(`/withdrawals?status=${status}${before ? `&before=${before}` : ""}`, 15_000);
  return (
    <Panel title={status === "pending" ? "Payout approvals" : "Transaction history"} icon={Wallet}>
      <div className="admin-segments mb-5" role="group" aria-label="Withdrawal views">
        {(["pending", "paid"] as const).map(view => <Button key={view} type="button" variant="ghost"
          aria-pressed={status === view} onClick={() => { setStatus(view); setBefore(null); setNotice(""); }}>
          {view === "pending" ? "Pending approval" : "Transaction history"}
        </Button>)}
      </div>
      {notice && <p role="status" className="mb-3 text-sm text-emerald-800">{notice}</p>}
      {!result.data ? <LoadState {...result} /> : result.data.rows.length ? (
        <ul className="grid gap-3">
          {result.data.rows.map(row => <li key={row.id} className="grid gap-3 rounded-xl border border-neutral-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/admin/creators/${row.creatorId}`} className="break-words font-semibold underline-offset-4 hover:underline">{row.creator}</Link>
                <p className="mt-1 text-xs text-neutral-600">Requested {displayDate(row.createdAt)} · #{row.id}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold tabular-nums">{withdrawalCurrency(row.payoutAmount)}</p>
                <p className="text-xs text-neutral-600">{row.status === "paid" ? "Amount sent" : "Amount to send"}</p>
              </div>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div><dt className="text-neutral-600">Requested</dt><dd className="tabular-nums">{withdrawalCurrency(row.requestedAmount)}</dd></div>
              <div><dt className="text-neutral-600">{row.status === "paid" ? "Withdrawal fee collected" : "Withdrawal fee on payout"}</dt><dd className="tabular-nums">{withdrawalCurrency(row.feeAmount)}</dd></div>
              {Number(row.previouslyChargedAmount) > 0 && <div>
                <dt className="text-neutral-600">Credit already charged a support fee</dt>
                <dd className="tabular-nums">{withdrawalCurrency(row.previouslyChargedAmount)}</dd>
              </div>}
            </dl>
            <p className="break-all text-sm text-neutral-700">{withdrawalMethods[row.method]}{row.bank ? ` · ${row.bank}` : ""} · {row.account}</p>
            {row.status === "pending" ? <WithdrawalApproval row={row} onApproved={() => {
              setNotice("Withdrawal marked paid.");
              result.retry();
            }} /> : (
              <p className="break-words text-xs text-neutral-600">
                {row.reviewedAt && `Approved ${displayDate(row.reviewedAt)}`}{row.reference && ` · Transfer reference ${row.reference}`}
              </p>
            )}
          </li>)}
        </ul>
      ) : <EmptyState icon={Wallet} title={status === "pending" ? "No pending withdrawals." : "No completed withdrawals."} />}
      <Pager before={before} next={result.data?.next} change={setBefore} />
    </Panel>
  );
}

const actionLabels: Record<string, string> = {
  "withdrawal.approved": "Withdrawal approved",
  "platform.registrations_opened": "Creator registrations reopened",
  "platform.registrations_paused": "Creator registrations paused",
  "platform.checkout_opened": "Support checkout reopened",
  "platform.checkout_finish_pending": "New checkouts paused",
  "platform.checkout_paused": "New and pending checkouts paused",
  "platform.maintenance_enabled": "Maintenance mode enabled",
  "platform.maintenance_disabled": "Maintenance mode disabled",
  "owner.provisioned": "Owner enrolled",
  "owner.signed_in": "Owner signed in",
  "owner.signed_out": "Owner signed out",
  "account.created": "Account created",
  "account.signed_in": "Signed in",
  "profile.updated": "Profile updated",
  "profile.username_changed": "Username changed",
  "creator.suspended": "Creator suspended",
  "creator.restored": "Creator restored",
  "creator.sessions_revoked": "Creator sessions revoked",
  "creator.profile_updated": "Owner edited creator profile",
  "creator.username_changed": "Owner changed creator username",
  "creator.email_changed": "Owner changed creator sign-in email",
  "test.completed": "Test payment completed",
  "test.cancelled": "Test payment cancelled",
  "test.expired": "Test payment expired",
};

function Timeline({ events }: { events: (AdminEvent | AuditEvent | CreatorTimelineEvent)[] }) {
  return events.length ? <ul className="divide-y divide-neutral-100">
    {events.map((event) => (
      <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 py-3.5 text-sm" key={event.id}>
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-neutral-100 text-neutral-700">
          {event.action.startsWith("test.") ? <ReceiptText className="size-4" /> :
            "actor" in event && (!("source" in event) || event.source === "owner") ? <Shield className="size-4" /> : <Activity className="size-4" />}
        </span>
        <div className="grid min-w-0 content-start gap-1">
          <div className="flex flex-wrap justify-between gap-2">
            <strong className="break-words font-semibold">{actionLabels[event.action] ?? event.action}</strong>
            <span className="text-xs text-neutral-500">
              {"timeKnown" in event && !event.timeKnown && "Checkout started "}
              <time dateTime={event.createdAt}>{displayDate(event.createdAt)}</time>
            </span>
          </div>
          {"targetUserId" in event && <p className="text-xs text-neutral-500">
            {event.actor ?? "Former administrator"}{event.targetUserId ? ` · Account #${event.targetUserId}` : ""}
          </p>}
          {"source" in event && <p className="text-xs text-neutral-500">
            {event.source === "owner" && (event.actor ?? "Former administrator")}
            {event.source === "account" && "Creator account"}
            {event.source === "test" && <>Simulated · {event.amount && money.format(event.amount as `${number}`)}
              {!event.timeKnown && " · Outcome time unavailable"}</>}
          </p>}
          {"reason" in event && event.reason && <p className="break-words text-neutral-600">{event.reason}</p>}
        </div>
      </li>
    ))}
  </ul> : <EmptyState icon={ClipboardList} title="No events recorded yet." />;
}

function Audit() {
  const [before, setBefore] = useState<number | null>(null);
  const result = useAdminData<AdminPage<AuditEvent>>(`/audit${before ? `?before=${before}` : ""}`);
  return (
    <Panel title="Administrative actions" icon={ClipboardList}>
      {result.data ? <Timeline events={result.data.rows} /> : <LoadState {...result} />}
      <Pager before={before} next={result.data?.next} change={setBefore} />
    </Panel>
  );
}

const detailTabs = ["Profile", "Traffic", "Transactions", "Activity"] as const;
const activityTypes = {
  account: ["account.created", "account.signed_in", "profile.updated", "profile.username_changed"],
  owner: ["creator.suspended", "creator.restored", "creator.sessions_revoked",
    "creator.profile_updated", "creator.username_changed", "creator.email_changed"],
  test: ["test.completed", "test.cancelled", "test.expired"],
};

function CreatorSessions({ id, revoked }: { id: number; revoked: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !reason.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await revokeCreatorSessions(id, reason.trim());
      setReason("");
      setNotice("Sessions revoked. The creator must sign in again.");
      revoked();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Session security" icon={KeyRound}>
      <form onSubmit={submit} className="grid gap-3">
        <p className="text-sm text-neutral-600">Sign the creator out on all devices. They can sign in again if their account is active.</p>
        <Label htmlFor="session-revocation-reason">Reason</Label>
        <Textarea id="session-revocation-reason" required maxLength={400} rows={2} value={reason}
          disabled={busy} onChange={(event) => setReason(event.target.value)} />
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="interaction-feedback text-sm text-emerald-800">{notice}</p>}
        <Button type="submit" variant="outline" className={`${outlined} w-fit`} disabled={busy || !reason.trim()}>
          {busy ? "Revoking…" : "Revoke all sessions"}
        </Button>
      </form>
    </Panel>
  );
}

function CreatorActivity({ id }: { id: number }) {
  const [source, setSource] = useState<"all" | keyof typeof activityTypes>("all");
  const [action, setAction] = useState("");
  const [before, setBefore] = useState<string | null>(null);
  const params = new URLSearchParams({ source, action });
  if (before !== null) params.set("before", String(before));
  const result = useAdminData<AdminPage<CreatorTimelineEvent, string>>(`/creators/${id}/timeline?${params}`);
  const actions = source === "all" ? Object.values(activityTypes).flat() : activityTypes[source];

  return (
    <div className="grid gap-4">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Activity timeline" icon={Activity}>
          <div className="mb-4 flex flex-wrap gap-2">
            <select aria-label="Event source" className={selectField}
              value={source} onChange={(event) => { setSource(event.target.value as typeof source); setAction(""); setBefore(null); }}>
              <option value="all">All sources</option>
              <option value="account">Creator account</option>
              <option value="owner">Owner actions</option>
              <option value="test">Test payments</option>
            </select>
            <select aria-label="Event type" className={selectField}
              value={action} onChange={(event) => { setAction(event.target.value); setBefore(null); }}>
              <option value="">All event types</option>
              {actions.map((type) => <option key={type} value={type}>{actionLabels[type]}</option>)}
            </select>
          </div>
          {result.data ? <Timeline events={result.data.rows} /> : <LoadState {...result} />}
          <Pager before={before} next={result.data?.next} change={setBefore} />
        </Panel>
        <CreatorSessions id={id} revoked={() => {
          setSource("all");
          setAction("");
          setBefore(null);
          result.retry();
        }} />
      </div>
      <Traffic path={`/creators/${id}/traffic`} />
    </div>
  );
}

function ManagedProfileForm({ id, profile, reload, saved }: {
  id: number; profile: EditableCreatorProfile; reload: () => void; saved: () => void;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [username, setUsername] = useState(profile.username);
  const [email, setEmail] = useState(profile.email);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [about, setAbout] = useState(profile.about ?? "");
  const [photo, setPhoto] = useState(profile.profilePhoto);
  const [reason, setReason] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const busy = preparing || saving;
  const uploaded = photo?.startsWith("data:image/jpeg;base64,") ?? false;
  const fields = {
    fullName: fullName.trim(), username, email: email.trim().toLowerCase(),
    bio: bio.trim() || null, about: about.trim() || null, profilePhoto: photo?.trim() || null,
  };
  const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
    value !== profile[key as keyof typeof fields]));
  const changed = Object.keys(changes).length > 0;

  async function upload(file: File) {
    setPreparing(true);
    setError("");
    try {
      setPhoto(await preparePhoto(file));
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPreparing(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || conflict || !changed || !reason.trim()) return;
    setSaving(true);
    setError("");
    try {
      await updateManagedCreator(id, { ...changes, revision: profile.revision, reason: reason.trim() });
      saved();
    } catch (error) {
      setError(errorMessage(error));
      setConflict(error instanceof ApiError && error.status === 412);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="managed-full-name">Full name</Label>
            <Input id="managed-full-name" required maxLength={100} className="h-10"
              value={fullName} onChange={(event) => setFullName(event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="managed-username">Username</Label>
            <Input id="managed-username" required maxLength={30} pattern="[a-z0-9_]+" className="h-10" autoComplete="off"
              value={username} onChange={(event) => setUsername(normalizeUsername(event.target.value))} />
          </div>
        </div>
        {username !== profile.username && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950">
          The public link will change to /{username || "username"}. Chokh traffic for the new link starts from the rename.
        </p>}
        <div className="grid gap-2">
          <Label htmlFor="managed-bio">Bio</Label>
          <Textarea id="managed-bio" maxLength={300} rows={2} aria-describedby="managed-bio-count" value={bio} onChange={(event) => setBio(event.target.value)} />
          <p id="managed-bio-count" className="text-right text-xs text-(--muted)">{bio.length} / 300</p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="managed-about">About</Label>
          <Textarea id="managed-about" maxLength={2000} rows={5} value={about} aria-describedby="managed-about-count"
            onChange={(event) => setAbout(event.target.value)} />
          <p id="managed-about-count" className="text-right text-xs text-(--muted)">{about.length} / 2000</p>
        </div>
        <div className="grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-(--yellow-soft) text-sm font-semibold text-(--ink)">
              {initials(fullName)}
              {uploaded && photo && <Image src={photo} fill sizes="44px" unoptimized alt="Creator photo preview" className="object-cover" />}
            </div>
            <div className="flex flex-wrap gap-2">
              <Label htmlFor="managed-photo-upload" className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3">
                <Upload aria-hidden="true" className="size-4" />{preparing ? "Preparing…" : "Upload photo"}
                <input id="managed-photo-upload" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) void upload(file);
                  }} />
              </Label>
              {photo && <Button type="button" variant="ghost" onClick={() => setPhoto(null)}>Remove photo</Button>}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="managed-photo-url">Profile photo URL</Label>
            <Input id="managed-photo-url" type="url" className="h-10" placeholder={uploaded ? "Uploaded photo selected" : "https://example.com/photo.jpg"}
              value={uploaded ? "" : photo ?? ""} onChange={(event) => setPhoto(event.target.value)} />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="managed-email">Sign-in email</Label>
          <Input id="managed-email" type="email" required maxLength={255} autoComplete="off" className="h-10"
            value={email} onChange={(event) => setEmail(event.target.value)} />
          {fields.email !== profile.email && <p className="text-xs text-amber-900">Saving a new email signs the creator out on all devices.</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="managed-profile-reason">Reason for editing</Label>
          <Textarea id="managed-profile-reason" required rows={2} maxLength={400}
            value={reason} onChange={(event) => setReason(event.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className={primary} disabled={busy || conflict || !changed || !reason.trim() || !fields.fullName || !username}>
            {saving ? "Saving…" : "Save creator profile"}
          </Button>
          {conflict && <Button type="button" variant="outline" className={outlined} onClick={reload}>Reload profile</Button>}
        </div>
      </fieldset>
    </form>
  );
}

function ManagedProfile({ id, saved }: { id: number; saved: () => void }) {
  const result = useAdminData<EditableCreatorProfile>(`/creators/${id}/profile`);
  return <Panel title="Edit creator profile" icon={Users}>
    {result.data ? <ManagedProfileForm key={result.data.revision} id={id} profile={result.data} reload={result.retry} saved={saved} /> :
      <LoadState {...result} />}
  </Panel>;
}

function CreatorDetails({ id }: { id: number }) {
  const query = creatorFilterQuery(readCreatorFilters(useSearchParams()));
  const [tab, setTab] = useState<(typeof detailTabs)[number]>("Profile");
  const result = useAdminData<CreatorDetail>(`/creators/${id}?summary=1`);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const data = result.data;
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || busy || !reason.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const status = data.creator.status === "active" ? "suspended" : "active";
      await changeCreatorStatus(id, status, reason.trim());
      setReason("");
      setNotice(status === "suspended" ? "Creator suspended." : "Creator restored.");
      result.retry();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid grid-cols-1 gap-5">
      <Button variant="outline" className={`${outlined} w-fit`} nativeButton={false} render={<Link href={`/admin/creators${query}`} />}><ArrowLeft aria-hidden="true" /> All creators</Button>
      {notice && <p role="status" className="interaction-feedback text-sm text-emerald-800">{notice}</p>}
      {!data ? <LoadState {...result} /> : (
        <>
          <Card className="landing-metal-rim dashboard-metal-subtle rounded-3xl py-4 shadow-sm ring-0 sm:py-5">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <AdminCreatorAvatar creator={data.creator} size={48} className="size-12 bg-(--yellow-soft) text-(--ink)" />
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold tracking-tight">{data.creator.fullName}</h2>
                  <p className="break-all text-sm text-neutral-600">@{data.creator.username} · {data.creator.email}</p>
                </div>
              </div>
              <Status status={data.creator.status} />
            </CardContent>
          </Card>
          <nav aria-label="Creator detail sections" className="admin-segments">
            {detailTabs.map((label) => (
              <Button key={label} variant="ghost" aria-current={label === tab ? "page" : undefined}
                onClick={() => setTab(label)}>{label}</Button>
            ))}
          </nav>
          {tab === "Profile" && <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <ManagedProfile id={id} saved={() => {
              setNotice("Creator profile saved.");
              result.retry();
            }} />
            <div className="grid min-w-0 gap-4">
              <Panel title="Public page" icon={Globe}>
                <div className="grid gap-3 text-sm text-neutral-600">
                  <p>Joined {displayDate(data.creator.createdAt)}</p>
                  {data.creator.status === "active" && <Link href={`/${encodeURIComponent(data.creator.username)}`} target="_blank" className="w-fit text-sm font-semibold underline">View public profile</Link>}
                  {data.moderation && <div className="rounded-xl bg-neutral-50 px-3">
                    <Timeline events={[data.moderation]} />
                  </div>}
                </div>
              </Panel>
              <Panel title="Account access" icon={Shield}>
                <form onSubmit={update} className="grid gap-3">
                  <p className="text-sm text-neutral-600">
                    {data.creator.status === "active" ? "Suspension signs the creator out, hides the public profile, and blocks new support." : "Restoring this creator reopens their public page and allows them to sign in again."}
                  </p>
                  <Label htmlFor="moderation-reason">Reason</Label>
                  <Textarea id="moderation-reason" required maxLength={400} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
                  {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
                  <Button type="submit" disabled={busy || !reason.trim()} variant={data.creator.status === "active" ? "destructive" : "default"}
                    className={data.creator.status === "active" ? "h-9 w-fit bg-red-50 px-4 text-red-800 hover:bg-red-100" : `${primary} w-fit`}>
                    {busy ? "Saving…" : data.creator.status === "active" ? "Suspend creator" : "Restore creator"}
                  </Button>
                </form>
              </Panel>
            </div>
          </div>}
          {tab === "Traffic" && <Traffic path={`/creators/${id}/traffic`} />}
          {tab === "Transactions" && <Finance path={`/creators/${id}/finance`} />}
          {tab === "Activity" && <CreatorActivity id={id} />}
        </>
      )}
    </div>
  );
}

const checkoutOptions = {
  open: "Open checkout",
  finish_pending: "Pause new checkouts",
  paused: "Pause new and pending checkouts",
} as const;

function PlatformForm({ settings, saved, reload }: {
  settings: PlatformControls;
  saved: () => void;
  reload: () => void;
}) {
  const [registrationsOpen, setRegistrationsOpen] = useState(settings.registrationsOpen);
  const [checkoutPolicy, setCheckoutPolicy] = useState(settings.checkoutPolicy);
  const [maintenance, setMaintenance] = useState(settings.maintenance);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const dirty = registrationsOpen !== settings.registrationsOpen ||
    checkoutPolicy !== settings.checkoutPolicy || maintenance !== settings.maintenance;
  const selectStyle = `${selectField} block w-full`;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || conflict || !dirty || !reason.trim()) return;
    setBusy(true);
    setError("");
    try {
      await updatePlatformControls({ registrationsOpen, checkoutPolicy, maintenance, version: settings.version, reason: reason.trim() });
      saved();
    } catch (error) {
      setError(errorMessage(error));
      setConflict(error instanceof ApiError && error.status === 409);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Creator registrations" icon={Users}>
          <Label htmlFor="platform-registration" className="sr-only">Creator registration policy</Label>
          <select id="platform-registration" disabled={busy} value={String(registrationsOpen)} className={selectStyle}
            onChange={(event) => setRegistrationsOpen(event.target.value === "true")}>
            <option value="true">Allow new creators</option>
            <option value="false">Pause new registrations</option>
          </select>
          <p className="mt-2 text-sm text-neutral-600">Existing creators keep account access when registration is paused.</p>
        </Panel>
        <Panel title="Support checkout" icon={CreditCard}>
          <Label htmlFor="platform-checkout" className="sr-only">Checkout policy</Label>
          <select id="platform-checkout" disabled={busy} className={selectStyle} value={checkoutPolicy}
            onChange={(event) => setCheckoutPolicy(event.target.value as PlatformControls["checkoutPolicy"])}>
            {Object.entries(checkoutOptions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <p className="mt-2 text-sm text-neutral-600">Pause new checkouts to let pending ones finish, or pause both. Payment history stays available in Finance.</p>
        </Panel>
      </div>
      <Panel title="Maintenance mode" icon={Settings2}>
        <Label htmlFor="platform-maintenance" className="sr-only">Maintenance mode</Label>
        <select id="platform-maintenance" disabled={busy} className={selectStyle} value={String(maintenance)}
          onChange={(event) => setMaintenance(event.target.value === "true")}>
          <option value="false">Public site available</option>
          <option value="true">Enable maintenance mode</option>
        </select>
        <p className="mt-2 text-sm text-neutral-600">Maintenance takes the public site and creator actions offline. You can still use the owner console to reopen the site.</p>
        {maintenance && !settings.maintenance && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Saving these changes will take the public site offline.</p>}
      </Panel>
      <Panel title="Save changes">
        <div className="grid gap-3">
          <Label htmlFor="platform-reason">Reason</Label>
          <Textarea id="platform-reason" value={reason} required maxLength={400} disabled={busy}
            onChange={(event) => setReason(event.target.value)} placeholder="Why are you making these changes?" />
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!dirty || !reason.trim() || busy || conflict} className={primary}>{busy ? "Saving…" : "Save platform settings"}</Button>
            {conflict && <Button type="button" variant="outline" className={outlined} onClick={reload}>Reload settings</Button>}
          </div>
        </div>
      </Panel>
    </form>
  );
}

function Platform() {
  const result = useAdminData<PlatformControls>("/platform");
  const [notice, setNotice] = useState("");
  return (
    <div className="grid gap-4">
      {notice && <p role="status" className="interaction-feedback text-sm text-emerald-800">{notice}</p>}
      {result.data ? <PlatformForm key={result.data.version} settings={result.data} reload={result.retry} saved={() => {
        setNotice("Platform settings saved.");
        result.retry();
      }} /> : <LoadState {...result} />}
    </div>
  );
}

function elapsed(seconds: number) {
  const minutes = Math.max(0, Math.floor(seconds / 60));
  if (!minutes) return "Under a minute";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} days ${hours % 24} hr`;
}

function ServiceStatus({ name, check, icon, uptime }: { name: string; check: ServiceCheck; icon: LucideIcon; uptime?: number }) {
  const labels = { healthy: "Operational", unavailable: "Unavailable", unconfigured: "Setup required" };
  const tone = {
    healthy: "bg-emerald-50 text-emerald-800",
    unavailable: "bg-red-50 text-red-800",
    unconfigured: "bg-neutral-100 text-neutral-700",
  };
  return (
    <Panel title={name} icon={icon}>
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone[check.status]}`}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{labels[check.status]}</span>
      <dl className="mt-4 space-y-3 border-t border-neutral-200 pt-3 text-sm">
        <div><dt className="text-xs text-neutral-500">Checked</dt><dd>{displayDate(check.checkedAt)}</dd></div>
        <div><dt className="text-xs text-neutral-500">Last successful check</dt><dd>{check.lastSuccessAt ? displayDate(check.lastSuccessAt) : "None recorded"}</dd></div>
        {check.failingSince && <div><dt className="text-xs text-neutral-500">Failing since</dt><dd>{displayDate(check.failingSince)}</dd></div>}
        {!check.failingSince && check.lastFailureAt && <div><dt className="text-xs text-neutral-500">Last observed failure</dt><dd>{displayDate(check.lastFailureAt)}</dd></div>}
        {uptime !== undefined ? <div><dt className="text-xs text-neutral-500">Process uptime</dt><dd>{elapsed(uptime)}</dd></div> :
          check.latencyMs !== null && <div><dt className="text-xs text-neutral-500">Response time</dt><dd>{integer.format(check.latencyMs)} ms</dd></div>}
      </dl>
    </Panel>
  );
}

function LivenessFallback() {
  const [reachable, setReachable] = useState<boolean>();
  useEffect(() => {
    const controller = new AbortController();
    request<{ alive: boolean }>("/api/health/live", {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5_000)]),
    }).then(({ data }) => {
      if (!controller.signal.aborted) setReachable(data.alive);
    }).catch(() => {
      if (!controller.signal.aborted) setReachable(false);
    });
    return () => controller.abort();
  }, []);
  if (reachable === undefined) return null;
  return <p className="mt-3 text-sm text-neutral-600">
    {reachable ? "The API responds, but the owner health report is unavailable." : "This browser could not reach the API."}
  </p>;
}

const restoredRecords = {
  users: "Accounts",
  creator_profiles: "Creator profiles",
  creator_earnings: "Earnings entries",
  support_payments: "Payment ledger entries",
  mock_payments: "Test payments",
  admin_audit_logs: "Owner audit entries",
};

function Recovery({ history }: { history: RecoveryHistory }) {
  const { latestBackup, latestVerification, recent } = history;
  const backupAge = latestBackup?.finishedAt ? elapsed((Date.parse(history.checkedAt) - Date.parse(latestBackup.finishedAt)) / 1000) : null;
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Latest database backup" icon={Database}>
          {latestBackup?.finishedAt ? <div className="space-y-2 text-sm">
            <p className="text-lg font-semibold">{displayDate(latestBackup.finishedAt)}</p>
            <p className="text-neutral-600">Backup age · {backupAge}</p>
            {latestBackup.bytes !== undefined && <p className="text-neutral-600">{integer.format(Math.ceil(latestBackup.bytes / 1024))} KiB</p>}
            <p className="break-all font-mono text-xs text-neutral-500">{latestBackup.id}</p>
            {latestBackup.archiveAvailable === false && <p className="font-semibold text-red-800">The archive is missing or inaccessible.</p>}
          </div> : <p className="text-sm text-neutral-600">No successful backups recorded.</p>}
        </Panel>
        <Panel title="Latest verified restore" icon={ShieldCheck}>
          {latestVerification?.finishedAt ? <div className="space-y-2 text-sm">
            <p className="text-lg font-semibold">{displayDate(latestVerification.finishedAt)}</p>
            <p className="text-neutral-600">Restored in an isolated PostgreSQL database.</p>
            <p className="break-all font-mono text-xs text-neutral-500">{latestVerification.backupId}</p>
            {latestBackup && latestVerification.backupId !== latestBackup.id &&
              <p className="font-semibold text-amber-800">The newest backup has not been verified.</p>}
            {latestVerification.counts && <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-neutral-50 p-3">
              {Object.entries(restoredRecords).map(([key, label]) => {
                const count = latestVerification.counts?.[key];
                return <div key={key}><dt className="text-xs text-neutral-500">{label}</dt>
                  <dd className="font-semibold tabular-nums">{count && /^\d+$/.test(count) ? integer.format(BigInt(count)) : "—"}</dd>
                </div>;
              })}
            </dl>}
          </div> : <p className="text-sm text-neutral-600">No successful restore checks recorded.</p>}
        </Panel>
      </div>
      <Panel title="Recent recovery runs" icon={ClipboardList}>
        {!recent.length ? <p className="text-sm text-neutral-600">Backup and restore runs will appear here.</p> :
          <ul className="divide-y divide-neutral-100">
            {recent.map((run) => (
              <li key={run.id} className="grid gap-1 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{run.kind === "backup" ? "Database backup" : "Restore verification"}</strong>
                  <span className={run.status === "failed" || run.archiveAvailable === false ? "font-medium text-red-800" : "text-neutral-600"}>
                    {run.archiveAvailable === false ? "Archive unavailable" :
                      run.status === "running" ? (Date.parse(history.checkedAt) - Date.parse(run.startedAt) > 65 * 60_000 ? "Outcome unrecorded" : "In progress") :
                        run.status === "succeeded" ? "Passed" : "Failed"}
                  </span>
                </div>
                <time dateTime={run.finishedAt ?? run.startedAt} className="text-xs text-neutral-500">{displayDate(run.finishedAt ?? run.startedAt)}</time>
                <p className="break-all font-mono text-xs text-neutral-500">{run.backupId ?? run.id}</p>
                {run.failure && <p role="status" className="text-red-800">{run.failure}</p>}
              </li>
            ))}
          </ul>}
      </Panel>
    </div>
  );
}

function SystemOperations() {
  const health = useAdminData<SystemHealth>("/system/health", 30_000);
  const recovery = useAdminData<RecoveryHistory>("/system/recovery", 30_000);
  return (
    <div className="grid gap-5">
      {health.data ? <>
        <div className="grid gap-4 lg:grid-cols-3">
          <ServiceStatus name="Poysha API" icon={Server} check={health.data.api} uptime={health.data.uptimeSeconds} />
          <ServiceStatus name="PostgreSQL" icon={Database} check={health.data.postgres} />
          <ServiceStatus name="Chokh reporting" icon={Activity} check={health.data.chokh} />
        </div>
        {!health.data.historyStorageAvailable && <p role="status" className="text-sm text-amber-800">Health history storage is unavailable. Current checks are in memory.</p>}
      </> : <Panel title="Service checks">
        <LoadState {...health} />
        {health.error && <LivenessFallback />}
      </Panel>}
      <h2 className="text-xl font-semibold">Backup and recovery</h2>
      {recovery.data ? <Recovery history={recovery.data} /> : <Panel title="Recovery history"><LoadState {...recovery} /></Panel>}
    </div>
  );
}

function OwnerBrand() {
  return (
    <Link href="/admin" className="flex w-fit items-center gap-2.5 rounded-lg" aria-label="Poysha owner console">
      <Image src="/poysha-logo.png" width={34} height={34} alt="" className="size-[34px] shrink-0 rounded-lg" />
      <span className="text-[21px] font-extrabold tracking-tight">Poysha<span className="text-[#a68a00]">.</span></span>
    </Link>
  );
}

function OwnerAuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <AuthHeader />
      <div className="auth-card-wrap">
        <div className="auth-card landing-metal-rim">{children}</div>
      </div>
    </main>
  );
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
}

function AdminCreatorAvatar({ creator, size, className }: {
  creator: AdminCreator; size: number; className: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  const photo = creator.profilePhoto?.startsWith("data:image/jpeg;base64,") ? creator.profilePhoto : undefined;

  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center overflow-hidden rounded-xl font-semibold ${className}`}>
      {photo && photo !== failedSource ? (
        <Image key={photo} src={photo} alt="" width={size} height={size} unoptimized referrerPolicy="no-referrer"
          className="size-full object-cover" onError={() => setFailedSource(photo)} />
      ) : initials(creator.fullName)}
    </span>
  );
}

function OwnerSignIn({ signedIn }: { signedIn: (owner: Owner) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { data } = await signInOwner({
        email: String(values.get("email") ?? ""), password: String(values.get("password") ?? ""), code: String(values.get("code") ?? ""),
      });
      signedIn(data);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <OwnerAuthLayout>
      <h1>Owner sign-in</h1>
      <p>Use your owner credentials and authenticator code.</p>
      <form method="post" onSubmit={submit}>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" maxLength={255} required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <label>
          Authenticator code
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
            placeholder="6-digit code" className="tabular-nums" required />
        </label>
        {error && <div role="alert" className="auth-error">{error}</div>}
        <button type="submit" disabled={busy} className="auth-submit landing-metal-rim">{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </OwnerAuthLayout>
  );
}

export function AdminConsole({ section = "Overview", creatorId }: { section?: Section; creatorId?: number }) {
  const [owner, setOwner] = useState<Owner | null>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    readAdmin<Owner>("/session", controller.signal)
      .then(({ data }) => { if (!controller.signal.aborted) setOwner(data); })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) setOwner(null);
        else setError(errorMessage(error));
      });
    return () => controller.abort();
  }, [version]);

  async function logout() {
    setError("");
    setSigningOut(true);
    try {
      await signOutOwner();
      setOwner(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setOwner(null);
      else setError(errorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  if (owner === null) return <OwnerSignIn signedIn={(data) => {
    setError(""); setOwner(data);
  }} />;
  if (!owner) return (
    <OwnerAuthLayout>
      <h1>Owner console</h1>
      <div className="mt-5">
        <LoadState error={error} retry={() => {
          setError(""); setVersion((value) => value + 1);
        }} />
      </div>
      {error && section === "System health" && <LivenessFallback />}
    </OwnerAuthLayout>
  );

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[270px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <a href="#owner-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">Skip to content</a>
      <header className="border-b border-neutral-200 bg-white lg:sticky lg:top-0 lg:z-10 lg:col-start-2 lg:row-start-1 lg:bg-white/95 lg:backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-8 lg:px-10">
          <div className="lg:hidden"><OwnerBrand /></div>
          <div aria-label="Current location" className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
            <span className="text-(--muted)">Owner console</span>
            <ChevronRight aria-hidden="true" className="size-3.5 text-neutral-400" />
            <span className="font-semibold">{section}</span>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-(--yellow) text-xs font-bold">{initials(owner.fullName)}</span>
              <span className="max-w-48 truncate text-sm text-(--muted)">{owner.fullName}</span>
            </div>
            <Button variant="outline" className={outlined} disabled={signingOut} onClick={() => void logout()}><LogOut aria-hidden="true" /> {signingOut ? "Signing out…" : "Sign out"}</Button>
          </div>
        </div>
      </header>
      <aside className="px-4 pt-4 sm:px-8 lg:sticky lg:top-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-svh lg:overflow-y-auto lg:border-r lg:border-neutral-200 lg:bg-white lg:px-4 lg:pt-0 lg:pb-4">
        <div className="hidden h-16 items-center px-2 lg:flex"><OwnerBrand /></div>
        <nav aria-label="Owner console" className="grid grid-cols-2 gap-1 rounded-xl border border-neutral-200 bg-white p-1 min-[360px]:grid-cols-3 sm:grid-cols-4 lg:mt-9 lg:grid-cols-1 lg:border-0 lg:p-0">
          {navigation.map(({ label, href, Icon }, index) => (
            <div key={label} className="min-w-0">
              {(index === 0 || label === "Platform controls") && (
                <p className={`hidden px-3 pb-2 text-xs font-bold uppercase tracking-wider text-(--muted) lg:block ${index !== 0 ? "mt-5" : ""}`}>
                  {index === 0 ? "Owner console" : "Administration"}
                </p>
              )}
              <Link href={href} aria-current={section === label ? "page" : undefined}
                className={`dashboard-nav-link flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium leading-tight transition-colors lg:gap-3 lg:px-3 ${section === label ? "landing-metal-rim dashboard-metal-subtle" : "text-neutral-700 hover:bg-neutral-50 hover:text-(--ink)"}`}>
                <Icon className="size-4 shrink-0 lg:size-[18px]" strokeWidth={1.8} aria-hidden="true" /><span>{label}</span>
              </Link>
            </div>
          ))}
        </nav>
      </aside>
      <main id="owner-content" tabIndex={-1}
        className="admin-workspace mx-auto grid w-full min-w-0 max-w-[1440px] grid-cols-[minmax(0,1fr)] content-start gap-5 px-4 pt-6 pb-10 sm:px-8 sm:pt-10 lg:col-start-2 lg:row-start-2 lg:gap-6 lg:px-10"
        aria-labelledby="owner-section-title">
          {section !== "Overview" && <SectionHeading section={section} />}
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        {section === "Overview" && <Overview />}
        {section === "Creators" && (creatorId !== undefined
          ? <CreatorDetails key={creatorId} id={creatorId} />
          : <Creators />)}
        {section === "Finance" && <Finance />}
        {section === "Withdrawals" && <OwnerWithdrawals />}
        {section === "Audit log" && <Audit />}
        {section === "Platform controls" && <Platform />}
        {section === "System health" && <SystemOperations />}
      </main>
    </div>
  );
}
