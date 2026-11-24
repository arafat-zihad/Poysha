const { createHash } = require("node:crypto");
const { and, eq, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { creatorEarnings, creatorProfiles, paymentReconciliation, supportPayments, users } = require("../db/schema");
const { readControls } = require("./platform-controls");
const { netCreatorCredit } = require("./platform-fee");

const paymentIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const providerPattern = /^[a-z][a-z0-9_-]{0,31}$/;
const referencePattern = /^[!-~]{1,128}$/;

function normalizeAmount(value) {
  if (typeof value !== "string" || !/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) {
    throw new TypeError("Use an exact decimal payment amount with up to two decimal places.");
  }
  const [whole, fraction = ""] = value.split(".");
  return `${BigInt(whole)}.${fraction.padEnd(2, "0")}`;
}

function validateIdentity(id, provider) {
  if (typeof id !== "string" || !paymentIdPattern.test(id) ||
      typeof provider !== "string" || !providerPattern.test(provider)) {
    throw new TypeError("A payment ID and provider are required.");
  }
}

async function createPaymentIntent({ id, creatorProfileId, amount, currency = "BDT", provider }) {
  validateIdentity(id, provider);
  amount = normalizeAmount(amount);
  if (!Number.isSafeInteger(creatorProfileId) || creatorProfileId < 1 || amount === "0.00" || currency !== "BDT") {
    throw new TypeError("A creator and a positive BDT payment amount are required.");
  }
  const readIntent = async (connection) => {
    const [payment] = await connection.select().from(supportPayments).where(eq(supportPayments.id, id));
    if (!payment) return null;
    if (payment.creatorProfileId !== creatorProfileId || payment.amount !== amount ||
        payment.currency !== currency || payment.provider !== provider) return { result: "intent_conflict" };
    return { result: "existing", payment };
  };

  return db.transaction(async (tx) => {
    const existing = await readIntent(tx);
    if (existing) return existing;
    const settings = await readControls(tx, "share");
    if (settings.maintenance || settings.checkoutPolicy !== "open") return { result: "checkout_unavailable" };
    const [creator] = await tx.select({ status: users.status }).from(creatorProfiles)
      .innerJoin(users, eq(users.id, creatorProfiles.userId))
      .where(and(eq(creatorProfiles.id, creatorProfileId), eq(users.role, "creator")))
      .for("share", { of: users });
    if (creator?.status !== "active") return { result: "creator_unavailable" };
    const [payment] = await tx.insert(supportPayments).values({
      id, creatorProfileId, amount, currency, provider,
      reviewAfter: sql`now() + interval '30 minutes'`,
    }).onConflictDoNothing({ target: supportPayments.id }).returning();
    return payment ? { result: "created", payment } : readIntent(tx);
  });
}

async function recordFindings(tx, paymentId, codes, observation) {
  const { provider, reference, amount, currency } = observation;
  await tx.insert(paymentReconciliation).values(codes.map((code) => ({
    paymentId, code, observedProvider: provider, observedReference: reference,
    observedAmount: amount, observedCurrency: currency,
    observationKey: createHash("sha256").update(JSON.stringify([code, provider, reference, amount, currency])).digest("hex"),
  }))).onConflictDoNothing({ target: [paymentReconciliation.paymentId, paymentReconciliation.observationKey] });
  return { result: "review", codes };
}

// Call only after the server has independently verified a provider's captured-payment record.
async function recordVerifiedCapture({ id, provider, reference, amount, currency }) {
  validateIdentity(id, provider);
  amount = normalizeAmount(amount);
  if (typeof reference !== "string" || !referencePattern.test(reference) ||
      typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
    throw new TypeError("A provider transaction reference and ISO currency code are required.");
  }
  const observation = { provider, reference, amount, currency };

  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(supportPayments).where(eq(supportPayments.id, id)).for("update");
    if (!payment) return { result: "not_found" };
    const codes = [];
    if (payment.provider !== provider) codes.push("provider_mismatch");
    if (payment.amount !== amount) codes.push("amount_mismatch");
    if (payment.currency !== currency) codes.push("currency_mismatch");
    if (payment.status === "confirmed" && payment.providerReference !== reference) codes.push("reference_conflict");
    if (codes.length) return recordFindings(tx, payment.id, codes, observation);
    if (payment.status === "confirmed") return { result: "already_confirmed" };

    try {
      await tx.transaction((savepoint) => savepoint.update(supportPayments).set({
        status: "confirmed", providerReference: reference, confirmedAt: sql`clock_timestamp()`,
      }).where(eq(supportPayments.id, payment.id)));
    } catch (error) {
      const cause = error.cause ?? error;
      if (cause.code !== "23505" || cause.constraint !== "support_payments_provider_reference_idx") throw error;
      return recordFindings(tx, payment.id, ["duplicate_reference"], observation);
    }

    await tx.insert(creatorEarnings).values({
      creatorProfileId: payment.creatorProfileId, paymentId: payment.id,
      amount: netCreatorCredit(payment.amount), status: "pending",
    });
    return { result: "confirmed" };
  });
}

module.exports = { createPaymentIntent, recordVerifiedCapture };
