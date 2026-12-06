const DAY = 24 * 60 * 60 * 1000;
const DHAKA_OFFSET = 6 * 60 * 60 * 1000;
const TIMEZONE = "Asia/Dhaka";
const CACHE_TTL = 30_000;
const MAX_CACHE_ENTRIES = 500;
const BREAKDOWN_LIMIT = 1000;
const cache = new Map();
const inFlight = new Map();

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Invalid Chokh pageview count");
  }
  return value;
}

function readPoints(data) {
  return data.points.map(({ start, metrics }) => ({
    start: count(start),
    views: count(metrics.pageviews),
  }));
}

function readRows(data) {
  return data.rows
    .map(({ key, metrics }) => {
      if (typeof key !== "string") throw new Error("Invalid Chokh breakdown key");
      return { key, views: count(metrics.pageviews) };
    })
    .filter(({ views }) => views > 0)
    .sort((a, b) => b.views - a.views || a.key.localeCompare(b.key));
}

function change(current, previous) {
  return current !== null && previous > 0 ? ((current - previous) / previous) * 100 : null;
}

function referrerDomains(report, total) {
  if (!report) return null;

  const frontendHost = new URL(process.env.FRONTEND_URL).hostname;
  const counts = new Map();
  const unknown = "Direct / Unknown";
  let reported = 0;

  for (const { key, views } of report.rows) {
    reported += views;
    let domain = unknown;
    try {
      const url = new URL(key);
      if (["https:", "http:"].includes(url.protocol) && url.hostname) domain = url.hostname;
    } catch {
      // An absent or unparseable referrer has no identifiable external site.
    }
    if (domain !== frontendHost) counts.set(domain, (counts.get(domain) ?? 0) + views);
  }

  // Chokh's breakdown can omit null referrers. A complete response lets us count them.
  if (report.complete && total !== null && total > reported) {
    counts.set(unknown, (counts.get(unknown) ?? 0) + total - reported);
  }

  return Array.from(counts, ([key, views]) => ({ key, views }))
    .sort((a, b) => b.views - a.views || a.key.localeCompare(b.key))
    .slice(0, 5);
}

function includeUnknownViews(report, total) {
  if (!report) return null;
  const reportedViews = report.rows.reduce((sum, row) => sum + row.views, 0);
  if (!report.complete || total === null || total <= reportedViews) return report.rows;
  return [...report.rows, { key: "(unknown)", views: total - reportedViews }];
}

const systemNames = new Map([
  ["mac os", "macOS"],
  ["mac os x", "macOS"],
  ["macos", "macOS"],
  ["windows", "Windows"],
  ["android", "Android"],
  ["ios", "iOS"],
  ["ipados", "iPadOS"],
  ["chrome os", "ChromeOS"],
  ["chromeos", "ChromeOS"],
  ["linux", "Linux"],
  ["", "(unknown)"],
  ["unknown", "(unknown)"],
]);

function operatingSystemViews(report, total) {
  const rows = includeUnknownViews(report, total);
  if (!rows) return null;

  const counts = new Map();
  for (const { key, views } of rows) {
    const label = systemNames.get(key.trim().toLowerCase()) ?? key;
    counts.set(label, (counts.get(label) ?? 0) + views);
  }
  const unknown = counts.get("(unknown)");
  counts.delete("(unknown)");

  const systems = Array.from(counts, ([key, views]) => ({ key, views }))
    .sort((a, b) => b.views - a.views || a.key.localeCompare(b.key))
    .slice(0, 5);
  if (unknown) systems.push({ key: "(unknown)", views: unknown });
  return systems;
}

async function requestReport({ origin, siteId, token }, name, params) {
  const url = new URL(`/api/sites/${encodeURIComponent(siteId)}/stats/${name}`, origin);
  url.search = new URLSearchParams({ metrics: "pageviews", ...params });

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Chokh returned HTTP ${response.status}`);

  const body = await response.json();
  if (body.success !== true || body.meta?.timezone !== TIMEZONE || !body.data) {
    throw new Error("Unexpected Chokh report or site timezone");
  }
  return body.data;
}

async function loadReport({ origin, siteId, token, username, assignedAt, today, now, days, sharePerformance }) {
  const from = today - (days - 1) * DAY;
  const priorFrom = from - days * DAY;
  const filters = username ? JSON.stringify([{ dim: "page", op: "is", value: `/${username}` }]) : undefined;

  function report(name, rangeStart, rangeEnd, extra = {}) {
    return requestReport({ origin, siteId, token }, name, {
      from: Math.max(rangeStart, assignedAt), to: rangeEnd, ...extra,
      ...(filters && { filters }),
    });
  }

  async function aggregate(start, end) {
    if (Math.max(start, assignedAt) >= end) return 0;
    return count((await report("aggregate", start, end)).metrics.pageviews);
  }

  async function breakdown(dim, start = from, end = now) {
    if (assignedAt >= end) return { rows: [], complete: true };
    const data = await report("breakdown", start, end, { dim, limit: BREAKDOWN_LIMIT });
    return { rows: readRows(data), complete: data.rows.length < BREAKDOWN_LIMIT };
  }

  async function series() {
    const points = assignedAt >= now
      ? []
      : readPoints(await report("timeseries", from, now, { interval: "day" }));
    const viewsByDay = new Map(points.map(({ start, views }) => [start, views]));
    return Array.from({ length: days }, (_, index) => {
      const start = from + index * DAY;
      return { start, views: viewsByDay.get(start) ?? 0 };
    });
  }

  const total = aggregate(from, now);
  const requests = {
    total,
    previous: aggregate(priorFrom, from),
    today: assignedAt >= today ? total : aggregate(today, now),
    series: series(),
    countries: breakdown("country"),
    previousCountries: breakdown("country", priorFrom, from),
    referrers: breakdown("referrer"),
    systems: breakdown("os"),
    devices: breakdown("device"),
    ...(!username && { pages: breakdown("page") }),
    ...(sharePerformance && {
      shareSources: breakdown("utm_source"),
      shareCampaigns: breakdown("utm_campaign"),
    }),
  };
  const keys = Object.keys(requests);
  const results = await Promise.allSettled(Object.values(requests));
  const failed = keys.filter((_, index) => results[index].status === "rejected");
  if (failed.length) console.warn("Chokh reports unavailable:", failed.join(", "));
  const currentReports = keys.filter((key) => key !== "previous" && key !== "previousCountries");
  if (currentReports.every((key) => failed.includes(key))) return null;
  const values = Object.fromEntries(keys.map((key, index) => [
    key,
    results[index].status === "fulfilled" ? results[index].value : null,
  ]));
  const previousCountries = new Map(values.previousCountries?.rows.map(({ key, views }) => [key, views]));
  const totalChange = change(values.total, values.previous);

  return {
    totalViews: values.total,
    todayViews: values.today,
    change: values.total === null ? null : totalChange,
    series: values.series,
    pages: !username ? values.pages?.rows.slice(0, 5).map((row) => ({ ...row, change: null })) ?? null
      : values.total === null ? null : values.total === 0 ? [] : [
      { key: `/${username}`, views: values.total, change: totalChange },
    ],
    countries: values.countries?.rows.slice(0, 5).map((row) => ({
      ...row,
      change: change(row.views, previousCountries.get(row.key)),
    })) ?? null,
    referrers: referrerDomains(values.referrers, values.total),
    systems: operatingSystemViews(values.systems, values.total),
    devices: includeUnknownViews(values.devices, values.total),
    ...(sharePerformance && {
      sharePerformance: {
        sources: values.shareSources?.rows.filter(({ key }) => key && key !== "(unknown)").slice(0, 5) ?? null,
        campaigns: values.shareCampaigns?.rows.filter(({ key }) => key && key !== "(unknown)").slice(0, 5) ?? null,
      },
    }),
    partial: failed.length > 0,
  };
}

function chokhConnection() {
  const origin = process.env.NEXT_PUBLIC_CHOKH_URL?.trim();
  const siteId = process.env.NEXT_PUBLIC_CHOKH_SITE_ID?.trim();
  const token = process.env.CHOKH_API_KEY?.trim();
  if (!origin || !siteId || !token) return null;
  const { protocol } = new URL(origin);
  if (protocol !== "https:" && (protocol !== "http:" || process.env.NODE_ENV === "production")) {
    return null;
  }
  return { origin, siteId, token };
}

async function checkChokhReporting() {
  const connection = chokhConnection();
  if (!connection) return "unconfigured";
  const to = Date.now();
  const data = await requestReport(connection, "aggregate", { from: to - 60 * 60 * 1000, to });
  count(data.metrics.pageviews);
  return "healthy";
}

async function readCreatorAnalytics(profile, days = 7, { sharePerformance = false } = {}) {
  const connection = chokhConnection();
  if (!connection) return null;
  const now = Date.now();
  const today = Math.floor((now + DHAKA_OFFSET) / DAY) * DAY - DHAKA_OFFSET;
  // Chokh accepts integer milliseconds. Round past the assignment instant.
  const assignedAt = profile ? profile.usernameAssignedAt.getTime() + 1 : 0;
  const key = JSON.stringify([profile?.id, profile?.username, assignedAt, today, days, sharePerformance]);
  const cached = cache.get(key);
  if (cached && cached.until > now) return cached.data;
  if (inFlight.has(key)) return inFlight.get(key);

  const pending = loadReport({
    ...connection,
    username: profile?.username.toLowerCase(),
    assignedAt,
    today,
    now,
    days,
    sharePerformance,
  }).then((data) => {
    if (data && !data.partial) {
      if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
      cache.set(key, { data, until: Date.now() + CACHE_TTL });
    }
    return data;
  }).finally(() => inFlight.delete(key));

  inFlight.set(key, pending);
  return pending;
}

function readSiteAnalytics(days) {
  return readCreatorAnalytics(null, days);
}

module.exports = { readCreatorAnalytics, readSiteAnalytics, checkChokhReporting };
