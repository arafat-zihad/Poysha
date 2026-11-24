const { sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { accountActivity, adminAuditLogs, mockPayments, users } = require("../db/schema");
const { ownerProfileActions } = require("./creator-profile");

const pageSize = 25;
const eventTypes = {
  account: ["account.created", "account.signed_in", "profile.updated", "profile.username_changed"],
  owner: ["creator.suspended", "creator.restored", "creator.sessions_revoked", ...ownerProfileActions],
  test: ["test.completed", "test.cancelled", "test.expired"],
};

function parseCursor(value) {
  if (typeof value !== "string" || value.length > 80) return null;
  const [at, id] = value.split("|");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(at) ||
      !/^(?:account:[1-9]\d{0,18}|owner:[1-9]\d{0,18}|test:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.test(id) ||
      at.startsWith("0000") || value !== `${at}|${id}`) return null;
  const milliseconds = at.slice(0, 23) + "Z";
  const date = new Date(milliseconds);
  if (!Number.isFinite(date.valueOf()) || date.toISOString() !== milliseconds) return null;
  return { at, id };
}

async function readCreatorTimeline(creator, { source = "all", action = "", before } = {}) {
  if (typeof source !== "string" || (source !== "all" && !Object.hasOwn(eventTypes, source))) return null;
  const selected = source === "all" ? Object.keys(eventTypes) : [source];
  const sources = action === "" ? selected : selected.filter((name) => eventTypes[name].includes(action));
  const cursor = before === undefined ? null : parseCursor(before);
  if (!sources.length || (before !== undefined && !cursor)) return null;

  const tests = {
    action: sql`CASE WHEN ${mockPayments.status} = 'pending' THEN 'test.expired' ELSE 'test.' || ${mockPayments.status} END`,
    at: sql`CASE WHEN ${mockPayments.status} = 'pending' THEN ${mockPayments.expiresAt}
      ELSE COALESCE(${mockPayments.resolvedAt}, ${mockPayments.createdAt}) END`,
  };
  const queries = {
    account: sql`
      SELECT 'account:' || ${accountActivity.id} AS id, 'account' AS source, ${accountActivity.action},
        ${accountActivity.createdAt} AS occurred_at, NULL::text AS actor, NULL::text AS reason,
        NULL::text AS amount, true AS time_known
      FROM ${accountActivity} WHERE ${accountActivity.userId} = ${creator.id}`,
    owner: sql`
      SELECT 'owner:' || ${adminAuditLogs.id} AS id, 'owner' AS source, ${adminAuditLogs.action},
        ${adminAuditLogs.createdAt} AS occurred_at, ${users.fullName} AS actor, ${adminAuditLogs.reason},
        NULL::text AS amount, true AS time_known
      FROM ${adminAuditLogs} LEFT JOIN ${users} ON ${users.id} = ${adminAuditLogs.actorUserId}
      WHERE ${adminAuditLogs.targetUserId} = ${creator.id}`,
    test: sql`
      SELECT 'test:' || ${mockPayments.id} AS id, 'test' AS source, ${tests.action} AS action,
        ${tests.at} AS occurred_at, NULL::text AS actor, NULL::text AS reason,
        ${mockPayments.amount}::text AS amount,
        (${mockPayments.status} = 'pending' OR ${mockPayments.resolvedAt} IS NOT NULL) AS time_known
      FROM ${mockPayments}
      WHERE ${mockPayments.creatorProfileId} = ${creator.profileId}
        AND (${mockPayments.status} <> 'pending' OR ${mockPayments.expiresAt} <= statement_timestamp())`,
  };
  const branches = sources.map((name) => sql`(
    SELECT * FROM (${queries[name]}) AS events
    WHERE action IN (${sql.join((action ? [action] : eventTypes[name]).map((type) => sql`${type}`), sql`, `)})
      ${cursor ? sql`AND (occurred_at, id) < (${cursor.at}::timestamptz, ${cursor.id}::text)` : sql.empty()}
    ORDER BY occurred_at DESC, id DESC LIMIT ${pageSize + 1}
  )`);
  const { rows } = await db.execute(sql`
    SELECT id, source, action, actor, reason, amount, time_known AS "timeKnown",
      to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt"
    FROM (${sql.join(branches, sql` UNION ALL `)}) AS timeline
    ORDER BY occurred_at DESC, id DESC LIMIT ${pageSize + 1}
  `);
  const last = rows[pageSize - 1];
  return {
    rows: rows.slice(0, pageSize),
    next: rows.length > pageSize ? `${last.createdAt}|${last.id}` : null,
  };
}

module.exports = { readCreatorTimeline };
