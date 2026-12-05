const { and, desc, eq, lt, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { mockCheckoutEnabled, mockCreatorCredit } = require("../config/mock-payments");
const { adminAuditLogs, creatorEarnings, creatorProfiles, users, withdrawals } = require("../db/schema");
const { platformFee, withdrawalFeeBasisPoints } = require("./platform-fee");

const pageSize = 25;

function parseWithdrawal(body) {
  const { amount, method, account, bank, requestKey } = body ?? {};
  if (typeof amount !== "string" || !/^\d{1,12}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0 ||
      typeof requestKey !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestKey) ||
      !["bkash", "nagad", "rocket", "bank"].includes(method) || typeof account !== "string") return null;
  const destination = account.trim();
  const validAccount = method === "bank" ? /^\d{6,32}$/.test(destination) : /^01\d{9}$/.test(destination);
  if (!validAccount || (method === "bank" && (typeof bank !== "string" || !bank.trim() || bank.trim().length > 100))) return null;
  const [whole, fraction = ""] = amount.split(".");
  return { amount: `${BigInt(whole)}.${fraction.padEnd(2, "0")}`, method, account: destination,
    bank: method === "bank" ? bank.trim() : null, requestKey };
}

function creatorQuery(connection, userId) {
  return connection.select({ id: creatorProfiles.id, status: users.status, sessionVersion: users.sessionVersion })
    .from(creatorProfiles).innerJoin(users, eq(users.id, creatorProfiles.userId))
    .where(and(eq(users.id, userId), eq(users.role, "creator")));
}

function ledgerAmount(status) {
  return sql`COALESCE((SELECT SUM(${creatorEarnings.amount}) FROM ${creatorEarnings}
    WHERE ${creatorEarnings.creatorProfileId} = ${creatorProfiles.id}
      AND ${creatorEarnings.status} = ${status}), 0)`;
}

const withdrawalFee = sql`COALESCE(${withdrawals.feeAmount}, 0)`;
const payoutAmount = sql`(${withdrawals.amount} - ${withdrawalFee})`;

function withdrawalAmount(status, amount = withdrawals.amount) {
  return sql`COALESCE((SELECT SUM(${amount}) FROM ${withdrawals}
    WHERE ${withdrawals.creatorProfileId} = ${creatorProfiles.id} AND ${withdrawals.simulated} = ${mockCheckoutEnabled}
      AND ${withdrawals.status} = ${status}), 0)`;
}

function availableWithdrawalBalance() {
  const credit = mockCheckoutEnabled ? mockCreatorCredit : ledgerAmount("available");
  return sql`GREATEST(0, ${credit} - ${withdrawalAmount("pending")} - ${withdrawalAmount("paid")})::text`;
}

function paidWithdrawalBalance() {
  const historicalPayouts = mockCheckoutEnabled ? sql`0` : ledgerAmount("paid");
  return sql`(${withdrawalAmount("paid", payoutAmount)} + ${historicalPayouts})::text`;
}

async function readBalances(connection, profileId) {
  const [balances] = await connection.select({
    available: availableWithdrawalBalance(),
    pending: sql`${withdrawalAmount("pending")}::text`,
    paid: paidWithdrawalBalance(),
    onHold: sql`(${mockCheckoutEnabled ? sql`0` : ledgerAmount("pending")})::text`,
  }).from(creatorProfiles).where(eq(creatorProfiles.id, profileId));
  return balances;
}

function cents(value) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

const requestFields = {
  id: withdrawals.id, amount: withdrawals.amount, status: withdrawals.status,
  feeAmount: sql`${withdrawalFee}::text`, payoutAmount: sql`${payoutAmount}::text`,
};

const transactionFields = {
  ...requestFields,
  method: withdrawals.method, createdAt: withdrawals.createdAt, reviewedAt: withdrawals.reviewedAt,
};

function page(rows) {
  return { rows: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].id : null };
}

function readCreatorWithdrawals(userId, before) {
  return db.transaction(async (tx) => {
    const [creator] = await creatorQuery(tx, userId);
    if (!creator) return null;
    const scope = and(eq(withdrawals.creatorProfileId, creator.id), eq(withdrawals.simulated, mockCheckoutEnabled));
    const [pending] = await tx.select(requestFields).from(withdrawals)
      .where(and(scope, eq(withdrawals.status, "pending"))).limit(1);
    const rows = await tx.select({ ...transactionFields, accountLast4: sql`right(${withdrawals.account}, 4)` })
      .from(withdrawals).where(and(scope, before ? lt(withdrawals.id, before) : undefined))
      .orderBy(desc(withdrawals.id)).limit(pageSize + 1);
    return {
      balances: await readBalances(tx, creator.id),
      hasPending: !!pending, pendingWithdrawal: pending ?? null,
      feeBasisPoints: withdrawalFeeBasisPoints, ...page(rows),
    };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}

function requestWithdrawal(user, input) {
  return db.transaction(async (tx) => {
    const [creator] = await creatorQuery(tx, user.userId).for("update", { of: users });
    if (!creator) return "missing";
    if (creator.status !== "active") return "suspended";
    if (creator.sessionVersion !== user.sessionVersion) return "session";
    const [existing] = await tx.select({
      ...requestFields, creatorProfileId: withdrawals.creatorProfileId, simulated: withdrawals.simulated,
      method: withdrawals.method, account: withdrawals.account, bank: withdrawals.bank,
    }).from(withdrawals).where(eq(withdrawals.requestKey, input.requestKey));
    if (existing) {
      return existing.creatorProfileId === creator.id && existing.simulated === mockCheckoutEnabled &&
        ["amount", "method", "account", "bank"].every((field) => existing[field] === input[field])
        ? { id: existing.id, status: existing.status, amount: existing.amount,
          feeAmount: existing.feeAmount, payoutAmount: existing.payoutAmount } : "conflict";
    }
    const [pending] = await tx.select({ id: withdrawals.id }).from(withdrawals).where(and(
      eq(withdrawals.creatorProfileId, creator.id), eq(withdrawals.simulated, mockCheckoutEnabled), eq(withdrawals.status, "pending"),
    )).limit(1);
    if (pending) return "pending";
    const { available } = await readBalances(tx, creator.id);
    if (cents(input.amount) > cents(available)) return "balance";
    const [created] = await tx.insert(withdrawals).values({
      ...input, creatorProfileId: creator.id, simulated: mockCheckoutEnabled,
      feeAmount: platformFee(input.amount),
    }).onConflictDoNothing().returning(requestFields);
    return created ?? "conflict";
  });
}

async function readOwnerWithdrawals(status, before) {
  const rows = await db.select({
    ...transactionFields,
    // Previous owner clients use amount as the amount to send.
    amount: requestFields.payoutAmount, requestedAmount: withdrawals.amount,
    previouslyChargedAmount: withdrawals.previouslyChargedAmount,
    simulated: withdrawals.simulated, account: withdrawals.account,
    bank: withdrawals.bank, reference: withdrawals.reference, creator: users.fullName, creatorId: users.id,
  }).from(withdrawals).innerJoin(creatorProfiles, eq(withdrawals.creatorProfileId, creatorProfiles.id))
    .innerJoin(users, eq(users.id, creatorProfiles.userId))
    .where(and(eq(withdrawals.status, status), before ? lt(withdrawals.id, before) : undefined))
    .orderBy(desc(withdrawals.id)).limit(pageSize + 1);
  return page(rows);
}

function approveWithdrawal(id, ownerId, reference) {
  return db.transaction(async (tx) => {
    const [withdrawal] = await tx.select({ id: withdrawals.id, status: withdrawals.status,
      simulated: withdrawals.simulated, creatorId: users.id })
      .from(withdrawals).innerJoin(creatorProfiles, eq(withdrawals.creatorProfileId, creatorProfiles.id))
      .innerJoin(users, eq(users.id, creatorProfiles.userId)).where(eq(withdrawals.id, id)).for("update", { of: withdrawals });
    if (!withdrawal) return "missing";
    if (withdrawal.status === "paid") return "paid";
    if (!withdrawal.simulated && !reference) return "reference";
    await tx.update(withdrawals).set({
      status: "paid", reference: withdrawal.simulated ? null : reference,
      reviewedBy: ownerId, reviewedAt: new Date(),
    }).where(eq(withdrawals.id, id));
    await tx.insert(adminAuditLogs).values({
      actorUserId: ownerId, targetUserId: withdrawal.creatorId,
      action: "withdrawal.approved", reason: `Withdrawal #${id}`,
    });
    return "paid";
  });
}

module.exports = {
  availableWithdrawalBalance, paidWithdrawalBalance, parseWithdrawal, readCreatorWithdrawals,
  requestWithdrawal, readOwnerWithdrawals, approveWithdrawal,
};
