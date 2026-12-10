const { eq, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { mockCheckoutEnabled } = require("../config/mock-payments");
const { reservedUsernames } = require("../config/reserved-usernames");
const { creatorProfiles } = require("../db/schema");
const { readCreatorAnalytics } = require("../services/chokh-analytics");

async function readSupportActivity(profileId) {
  const { rows: [activity] } = await db.execute(sql`
    WITH bounds AS (
      SELECT ((date_trunc('day', statement_timestamp() AT TIME ZONE 'Asia/Dhaka')
               - interval '6 days') AT TIME ZONE 'Asia/Dhaka') AS start_at,
             statement_timestamp() AS end_at
    ), counts AS (
      SELECT COUNT(*) AS started, 0 AS completed, false AS mock
      FROM support_payments, bounds
      WHERE creator_profile_id = ${profileId} AND created_at BETWEEN start_at AND end_at
      UNION ALL
      SELECT 0, COUNT(*), false
      FROM support_payments, bounds
      WHERE creator_profile_id = ${profileId} AND status = 'confirmed'
        AND confirmed_at BETWEEN start_at AND end_at
      ${mockCheckoutEnabled ? sql`
        UNION ALL
        SELECT COUNT(*), 0, true
        FROM mock_payments, bounds
        WHERE creator_profile_id = ${profileId} AND created_at BETWEEN start_at AND end_at
        UNION ALL
        SELECT 0, COUNT(*), true
        FROM mock_payments, bounds
        WHERE creator_profile_id = ${profileId} AND status = 'completed'
          AND resolved_at IS NOT NULL
          AND COALESCE(resolved_at, created_at) BETWEEN start_at AND end_at
      ` : sql.empty()}
    )
    SELECT SUM(started)::int AS "checkoutsStarted",
           SUM(completed)::int AS "paymentsCompleted",
           bool_or(mock AND (started > 0 OR completed > 0)) AS "includesMockPayments"
    FROM counts
  `);
  return activity;
}

async function getCreatorAnalytics(req, res) {
  res.set("Cache-Control", "private, no-store");

  const { days } = req.query;
  if (days !== undefined && !["7", "30", "90"].includes(days)) {
    return res.status(400).json({ message: "Choose a 7, 30, or 90 day range." });
  }

  try {
    const [profile] = await db
      .select({
        id: creatorProfiles.id,
        username: creatorProfiles.username,
        usernameAssignedAt: creatorProfiles.usernameAssignedAt,
      })
      .from(creatorProfiles)
      .where(eq(creatorProfiles.userId, req.user.userId))
      .limit(1);

    if (!profile) {
      return res.status(404).json({ message: "Creator profile not found." });
    }
    if (reservedUsernames.has(profile.username.toLowerCase())) {
      return res.status(409).json({ message: "Your username conflicts with a Poysha page. Contact support to change it." });
    }

    if (![process.env.NEXT_PUBLIC_CHOKH_URL, process.env.NEXT_PUBLIC_CHOKH_SITE_ID, process.env.CHOKH_API_KEY]
      .every((value) => value?.trim())) {
      return res.status(503).json({ message: "Creator analytics is not configured yet. Contact Poysha support." });
    }

    if (res.locals.mobileCreator) {
      const data = await readCreatorAnalytics(profile, Number(days ?? 7), { sharePerformance: true });
      if (!data) return res.status(503).json({ message: "Creator analytics is temporarily unavailable." });
      return res.json({ message: "Creator analytics retrieved successfully.", data });
    }

    if (days !== undefined) {
      const views = await readCreatorAnalytics(profile, Number(days));
      if (!views) {
        return res.status(503).json({ message: "Creator analytics is temporarily unavailable." });
      }
      const { totalViews, change, series } = views;
      return res.json({ message: "Creator views retrieved successfully.", data: { totalViews, change, series } });
    }

    const [data, supportActivity] = await Promise.all([
      readCreatorAnalytics(profile, 7, { sharePerformance: true }),
      readSupportActivity(profile.id).catch((error) => {
        console.warn("Support activity unavailable:", error.cause?.code ?? error.code ?? error.name);
        return null;
      }),
    ]);
    if (!data) {
      return res.status(503).json({ message: "Creator analytics is temporarily unavailable." });
    }

    return res.json({ message: "Creator analytics retrieved successfully.", data: { ...data, supportActivity } });
  } catch (error) {
    const databaseCode = error.cause?.code ?? error.code;
    console.error("Get creator analytics failed:", databaseCode ?? error.name);
    if (databaseCode === "42703") {
      return res.status(503).json({ message: "Creator analytics needs a database update. Contact Poysha support." });
    }
    return res.status(503).json({ message: "Could not load creator analytics. Try again shortly." });
  }
}

module.exports = { getCreatorAnalytics };
