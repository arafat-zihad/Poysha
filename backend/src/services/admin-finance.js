const { once } = require("node:events");
const { and, desc, eq, gte, lt, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { creatorEarnings, creatorProfiles, mockPayments, paymentReconciliation, supportPayments, users } = require("../db/schema");

const pageSize = 25;
const statuses = {
  earnings: ["pending", "available", "paid"],
  simulations: ["pending", "completed", "cancelled", "expired"],
  payments: ["pending", "confirmed"],
};
const findings = ["amount_mismatch", "currency_mismatch", "provider_mismatch", "duplicate_reference", "reference_conflict"];
const reviewFilters = ["needs_review", "overdue", ...findings];
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function validId(value, kind) {
  return typeof value === "string" && (kind === "earnings"
    ? /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n
    : uuid.test(value));
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseFilters(query, kind) {
  const values = {};
  const fields = ["creator", "transaction", "status", "from", "to"];
  if (kind === "payments") fields.push("reference", "review");
  for (const key of fields) {
    if (query[key] === undefined) continue;
    if (typeof query[key] !== "string") return null;
    const value = query[key].trim();
    if (value) values[key] = value;
  }
  const { creator, transaction, status, from, to, reference, review } = values;
  if ((creator && creator.length > 100) || (transaction && !validId(transaction, kind)) ||
      (status && !statuses[kind].includes(status)) || (from && !validDate(from)) ||
      (to && !validDate(to)) || (from && to && from > to) ||
      (reference && !/^[!-~]{1,128}$/.test(reference)) || (review && !reviewFilters.includes(review))) return null;
  return values;
}

function parseCursor(value, kind) {
  const parts = typeof value === "string" && value.length <= 70 ? value.split("~") : [];
  const [date, id] = parts;
  const instant = new Date(date);
  if (parts.length !== 2 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(date)
      || !Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 19) !== date.slice(0, 19)
      || !validId(id, kind)) return null;
  return { date, id };
}

function makeQueries(kind, profileId, filters, connection = db) {
  const simulated = kind === "simulations";
  const ledger = kind === "payments";
  const records = { earnings: creatorEarnings, simulations: mockPayments, payments: supportPayments }[kind];
  const idType = kind === "earnings" ? sql`bigint` : sql`uuid`;
  const status = simulated ? sql`CASE WHEN ${mockPayments.status} = 'pending' AND ${mockPayments.expiresAt} <= now()
    THEN 'expired' ELSE ${mockPayments.status} END` : records.status;
  const contributes = simulated ? eq(mockPayments.status, "completed") : ledger ? eq(supportPayments.status, "confirmed") : sql`true`;
  const { creator, transaction, status: matchStatus, from, to, reference, review } = filters;
  const observations = sql`FROM ${paymentReconciliation} WHERE ${paymentReconciliation.paymentId} = ${supportPayments.id}`;
  const overdue = sql`(${supportPayments.status} = 'pending' AND ${supportPayments.reviewAfter} <= now())`;
  const hasFindings = (condition = sql.empty()) => sql`EXISTS (SELECT 1 ${observations} ${condition})`;
  const needsReview = sql`(${overdue} OR ${hasFindings()})`;
  const conditions = and(
    profileId === undefined ? undefined : eq(records.creatorProfileId, profileId),
    creator ? sql`(strpos(lower(${users.fullName}), lower(${creator})) > 0
      OR strpos(lower(${creatorProfiles.username}), lower(${creator})) > 0)` : undefined,
    transaction ? sql`${records.id} = ${transaction}::${idType}` : undefined,
    matchStatus ? eq(status, matchStatus) : undefined,
    from ? gte(records.createdAt, sql`(${from}::date::timestamp AT TIME ZONE 'Asia/Dhaka')`) : undefined,
    to ? lt(records.createdAt, sql`((${to}::date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka')`) : undefined,
    reference ? sql`(${supportPayments.providerReference} = ${reference}
      OR ${hasFindings(sql`AND ${paymentReconciliation.observedReference} = ${reference}`)})` : undefined,
    review === "needs_review" ? needsReview : review === "overdue" ? overdue :
      review ? hasFindings(sql`AND ${paymentReconciliation.code} = ${review}`) : undefined,
  );

  function select(fields) {
    return connection.select(fields).from(records)
      .innerJoin(creatorProfiles, eq(records.creatorProfileId, creatorProfiles.id))
      .innerJoin(users, eq(creatorProfiles.userId, users.id));
  }

  return {
    rows(before, limit = pageSize + 1) {
      const cut = before ? sql`(${records.createdAt}, ${records.id}) <
        (${before.date}::timestamptz, ${before.id}::${idType})` : undefined;
      return select({
        id: sql`${records.id}::text`,
        amount: records.amount,
        createdAt: sql`to_char(${records.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        username: creatorProfiles.username,
        creatorName: users.fullName,
        creatorId: users.id,
        status,
        contributes,
        resolvedAt: simulated ? mockPayments.resolvedAt : ledger ? supportPayments.confirmedAt : sql`null`,
        expiresAt: simulated ? mockPayments.expiresAt : sql`null`,
        ...(ledger && {
          currency: supportPayments.currency,
          provider: supportPayments.provider,
          providerReference: supportPayments.providerReference,
          reviewAfter: supportPayments.reviewAfter,
          overdue,
          reviewCodes: sql`ARRAY(SELECT DISTINCT ${paymentReconciliation.code} ${observations} ORDER BY ${paymentReconciliation.code})`,
        }),
      }).where(and(conditions, cut))
        .orderBy(desc(records.createdAt), desc(records.id)).limit(limit);
    },
    totals() {
      return select({
        count: sql`count(*)::int`,
        amount: sql`coalesce(sum(${records.amount}), 0)::text`,
        contributed: sql`coalesce(sum(${records.amount}) FILTER (WHERE ${contributes}), 0)::text`,
        ...(ledger && { needsReview: sql`count(*) FILTER (WHERE ${needsReview})::int` }),
      }).where(conditions);
    },
  };
}

async function readFinancialRecords(profileId) {
  const [earnings, simulations] = await Promise.all([
    makeQueries("earnings", profileId, {}).rows(undefined, pageSize),
    makeQueries("simulations", profileId, {}).rows(undefined, pageSize),
  ]);
  return { earnings: earnings.map((row) => ({ ...row, id: Number(row.id) })), simulations };
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  const escaped = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + escaped.replaceAll('"', '""') + '"';
}

async function exportCsv(req, res, profileId, filters) {
  const { kind } = req.params;
  const ledger = kind === "payments";
  const controller = new AbortController();
  const stop = () => controller.abort();
  res.once("close", stop);
  try {
    await db.transaction(async (tx) => {
      const queries = makeQueries(kind, profileId, filters, tx);
      let rows = await queries.rows(undefined, 500);
      if (controller.signal.aborted) return;
      res.attachment(`poysha-${kind}.csv`);
      res.set("Content-Type", "text/csv; charset=utf-8");
      const standard = "Transaction ID,Creator ID,Creator name,Username,Status,Amount BDT,Contributes to reported earnings,Created UTC,Resolved UTC";
      res.write(standard + (ledger
        ? ",Currency,Provider,Provider reference,Review after UTC,Review flags"
        : ",Expires UTC") + "\r\n");
      while (rows.length && !controller.signal.aborted) {
        const chunk = rows.map((row) => [
          row.id, row.creatorId, row.creatorName, row.username, row.status, row.amount,
          row.contributes ? "Yes" : "No", row.createdAt,
          row.resolvedAt?.toISOString(),
          ...(ledger ? [
            row.currency, row.provider, row.providerReference, row.reviewAfter.toISOString(),
            [...row.reviewCodes, ...(row.overdue ? ["overdue"] : [])].join(", "),
          ] : [row.expiresAt?.toISOString()]),
        ].map(csvCell).join(",")).join("\r\n") + "\r\n";
        if (!res.write(chunk)) await once(res, "drain", { signal: controller.signal });
        if (rows.length < 500 || controller.signal.aborted) break;
        const last = rows.at(-1);
        rows = await queries.rows({ date: last.createdAt, id: last.id }, 500);
      }
    }, { isolationLevel: "repeatable read", accessMode: "read only" });
    if (!controller.signal.aborted) res.end();
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  } finally {
    res.off("close", stop);
  }
}

async function showFinancialPage(req, res, profileId) {
  const { kind } = req.params;
  if (!Object.hasOwn(statuses, kind)) {
    return res.status(404).json({ message: "Financial report not found." });
  }
  const filters = parseFilters(req.query, kind);
  if (!filters) {
    return res.status(400).json({ message: "Enter valid filters for this transaction type and date range." });
  }
  if (req.query.format === "csv") return exportCsv(req, res, profileId, filters);
  const before = req.query.before === undefined ? undefined : parseCursor(req.query.before, kind);
  if (before === null) return res.status(400).json({ message: "Invalid transaction page." });

  const data = await db.transaction(async (tx) => {
    const queries = makeQueries(kind, profileId, filters, tx);
    const rows = await queries.rows(before);
    const [totals] = await queries.totals();
    const last = rows[pageSize - 1];
    return {
      rows: rows.slice(0, pageSize),
      next: rows.length > pageSize ? `${last.createdAt}~${last.id}` : null,
      totals,
    };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
  return res.json({ data });
}

async function showPaymentFindings(req, res, profileId) {
  const { paymentId } = req.params;
  const { before } = req.query;
  if (!validId(paymentId, "payments")) return res.status(404).json({ message: "Payment not found." });
  if (before !== undefined && !validId(before, "earnings")) {
    return res.status(400).json({ message: "Invalid reconciliation page." });
  }
  const [payment] = await db.select({ id: supportPayments.id }).from(supportPayments)
    .where(and(eq(supportPayments.id, paymentId),
      profileId === undefined ? undefined : eq(supportPayments.creatorProfileId, profileId)));
  if (!payment) return res.status(404).json({ message: "Payment not found." });
  const rows = await db.select({
    id: sql`${paymentReconciliation.id}::text`, code: paymentReconciliation.code,
    provider: paymentReconciliation.observedProvider, reference: paymentReconciliation.observedReference,
    amount: paymentReconciliation.observedAmount, currency: paymentReconciliation.observedCurrency,
    createdAt: paymentReconciliation.createdAt,
  }).from(paymentReconciliation)
    .where(and(eq(paymentReconciliation.paymentId, paymentId),
      before === undefined ? undefined : sql`${paymentReconciliation.id} < ${before}::bigint`))
    .orderBy(desc(paymentReconciliation.id)).limit(pageSize + 1);
  return res.json({ data: {
    rows: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].id : null,
  } });
}

module.exports = { readFinancialRecords, showFinancialPage, showPaymentFindings };
