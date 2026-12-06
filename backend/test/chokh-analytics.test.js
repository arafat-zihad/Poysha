const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readCreatorAnalytics } = require("../src/services/chokh-analytics");

const now = Date.parse("2026-11-23T10:00:00+06:00");
const today = Date.parse("2026-11-23T00:00:00+06:00");
const start = Date.parse("2026-11-17T00:00:00+06:00");
const prior = Date.parse("2026-11-10T00:00:00+06:00");
const oldAssignment = new Date("2026-11-01T00:00:00+06:00");
const row = (key, pageviews) => ({ key, metrics: { pageviews } });
const metric = (pageviews) => ({ metrics: { pageviews } });

function mockChokh(t, read) {
  const previousEnv = process.env;
  process.env = {
    ...previousEnv,
    FRONTEND_URL: "https://poysha.example",
    NEXT_PUBLIC_CHOKH_URL: "https://analytics.example",
    NEXT_PUBLIC_CHOKH_SITE_ID: "poysha",
    CHOKH_API_KEY: "test-token",
  };
  t.after(() => { process.env = previousEnv; });
  t.mock.method(Date, "now", () => now);
  return t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.origin, "https://analytics.example");
    assert.ok(url.pathname.startsWith("/api/sites/poysha/stats/"));
    assert.equal(options.headers.Authorization, "Bearer test-token");
    assert.equal(options.redirect, "error");
    const data = read(url.pathname.split("/").at(-1), url.searchParams);
    return data
      ? Response.json({ success: true, data, meta: { timezone: "Asia/Dhaka" } })
      : Response.json({ success: false }, { status: 503 });
  });
}

test("reads scoped Chokh traffic for the Dhaka calendar and coalesces concurrent reads", async (t) => {
  const fetch = mockChokh(t, (endpoint, params) => {
    assert.deepEqual(JSON.parse(params.get("filters")), [{ dim: "page", op: "is", value: "/mina" }]);
    assert.equal(params.get("metrics"), "pageviews");
    if (endpoint === "timeseries") {
      assert.equal(params.get("interval"), "day");
      return { points: [{ start: today, ...metric(1) }] };
    }

    const from = Number(params.get("from"));
    if (endpoint === "aggregate") {
      const views = new Map([[today, 1], [start, 3], [prior, 5]]).get(from);
      assert.notEqual(views, undefined);
      assert.equal(Number(params.get("to")), from === prior ? start : now);
      return metric(views);
    }

    return { rows: {
      country: [row("BD", from === prior ? 5 : 3)],
      device: [row("desktop", 3)],
      os: [row("macOS", 1), row("Mac OS", 1)],
      referrer: [row("https://source.example/private?secret=example", 1)],
    }[params.get("dim")] };
  });

  const profile = { id: 1, username: "mina", usernameAssignedAt: oldAssignment };
  const [report, concurrent] = await Promise.all([readCreatorAnalytics(profile), readCreatorAnalytics(profile)]);

  assert.equal(report, concurrent);
  assert.equal(await readCreatorAnalytics(profile), report);
  assert.equal(fetch.mock.callCount(), 9);
  assert.equal(report.totalViews, 3);
  assert.equal(report.todayViews, 1);
  assert.equal(report.change, -40);
  assert.deepEqual(report.series.map(({ views }) => views), [0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(report.pages, [{ key: "/mina", views: 3, change: -40 }]);
  assert.deepEqual(report.countries, [{ key: "BD", views: 3, change: -40 }]);
  assert.deepEqual(report.systems, [{ key: "macOS", views: 2 }, { key: "(unknown)", views: 1 }]);
  assert.deepEqual(report.referrers, [
    { key: "Direct / Unknown", views: 2 },
    { key: "source.example", views: 1 },
  ]);
  assert.equal(report.partial, false);
});

test("excludes prior ownership and returns remaining reports during a partial outage", async (t) => {
  const assigned = new Date(today + 10_000);
  const fetch = mockChokh(t, (endpoint, params) => {
    assert.equal(Number(params.get("from")), assigned.getTime() + 1);
    assert.deepEqual(JSON.parse(params.get("filters")), [{ dim: "page", op: "is", value: "/moved_name" }]);
    if (endpoint === "aggregate") return metric(2);
    if (endpoint === "timeseries") return { points: [{ start: today, ...metric(2) }] };
    if (params.get("dim") === "os") return null;
    return { rows: [] };
  });

  const report = await readCreatorAnalytics({ id: 2, username: "moved_name", usernameAssignedAt: assigned });

  assert.equal(fetch.mock.callCount(), 6);
  assert.equal(report.change, null);
  assert.equal(report.systems, null);
  assert.deepEqual(report.countries, []);
  assert.equal(report.todayViews, 2);
  assert.equal(report.partial, true);
});

test("returns unavailable when Chokh rejects every current report", async (t) => {
  mockChokh(t, () => null);
  assert.equal(await readCreatorAnalytics({ id: 3, username: "empty", usernameAssignedAt: oldAssignment }), null);
});

test("keeps an empty report distinct from provider failure", async (t) => {
  mockChokh(t, (endpoint) => {
    if (endpoint === "aggregate") return metric(0);
    if (endpoint === "timeseries") return { points: [] };
    return { rows: [] };
  });
  const report = await readCreatorAnalytics({ id: 4, username: "new_creator", usernameAssignedAt: oldAssignment });
  assert.equal(report.totalViews, 0);
  assert.equal(report.todayViews, 0);
  assert.equal(report.change, null);
  assert.equal(report.series.length, 7);
  assert.ok(report.series.every(({ views }) => views === 0));
  assert.deepEqual(report.pages, []);
  assert.equal(report.partial, false);
});

test("keeps separate cached traffic windows for the same creator", async (t) => {
  const spans = [];
  mockChokh(t, (endpoint, params) => {
    if (endpoint === "timeseries") {
      spans.push(Number(params.get("from")));
      return { points: [{ start: today, ...metric(1) }] };
    }
    return endpoint === "aggregate" ? metric(1) : { rows: [] };
  });
  const profile = { id: 5, username: "creator", usernameAssignedAt: new Date("2026-01-01T00:00:00Z") };
  const [week, month, quarter] = await Promise.all([7, 30, 90].map((days) => readCreatorAnalytics(profile, days)));
  assert.deepEqual([week.series.length, month.series.length, quarter.series.length], [7, 30, 90]);
  assert.deepEqual(spans, [6, 29, 89].map((days) => today - days * 86_400_000));
  assert.equal(await readCreatorAnalytics(profile, 30), month);
});

test("reports tagged links only for the requested creator and current username ownership", async (t) => {
  const assigned = new Date(start + 3_600_000);
  mockChokh(t, (endpoint, params) => {
    assert.deepEqual(JSON.parse(params.get("filters")), [{ dim: "page", op: "is", value: "/share_creator" }]);
    const from = Number(params.get("from"));
    assert.ok(from === assigned.getTime() + 1 || (endpoint === "aggregate" && from === today));
    if (endpoint === "aggregate") return metric(9);
    if (endpoint === "timeseries") return { points: [] };
    if (params.get("dim") === "utm_source") return { rows: [row("(unknown)", 6), row("youtube", 3)] };
    if (params.get("dim") === "utm_campaign") return { rows: [row("november_video", 3)] };
    return { rows: [] };
  });
  const profile = { id: 6, username: "share_creator", usernameAssignedAt: assigned };
  const [standard, dashboard] = await Promise.all([
    readCreatorAnalytics(profile), readCreatorAnalytics(profile, 7, { sharePerformance: true }),
  ]);

  assert.equal(standard.sharePerformance, undefined);
  assert.deepEqual(dashboard.sharePerformance, {
    sources: [{ key: "youtube", views: 3 }],
    campaigns: [{ key: "november_video", views: 3 }],
  });
  assert.equal(dashboard.partial, false);
});
