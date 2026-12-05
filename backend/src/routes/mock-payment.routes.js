const { randomUUID } = require("node:crypto");
const express = require("express");
const { and, eq, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { creatorProfiles, mockPayments, users } = require("../db/schema");
const { checkoutMessage, maintenanceMessage, readControls } = require("../services/platform-controls");
const { sandboxEnabled, SandboxError, startSandboxCheckout, verifySandboxCheckout } = require("../services/shurjopay-sandbox");

const router = express.Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!sandboxEnabled) {
    return res.status(404).json({ message: "ShurjoPay Sandbox is unavailable." });
  }
  next();
});

router.post("/", async (req, res) => {
  if (req.platformControls.checkoutPolicy !== "open") {
    return res.status(503).json({ message: checkoutMessage });
  }
  const { username, amount, supporterName = "", message = "", agreed } = req.body ?? {};
  if (typeof username !== "string" || !/^[a-z0-9_]{1,30}$/i.test(username) ||
      typeof amount !== "string" || !/^\d{1,10}(?:\.\d{1,2})?$/.test(amount) ||
      Number(amount) <= 0 || typeof supporterName !== "string" || supporterName.length > 80 ||
      typeof message !== "string" || message.length > 300 || agreed !== true) {
    return res.status(400).json({ message: "Enter a valid support amount and accept the terms to continue." });
  }

  const [creator] = await db.select({ id: creatorProfiles.id, status: users.status })
    .from(creatorProfiles)
    .innerJoin(users, eq(creatorProfiles.userId, users.id))
    .where(sql`lower(${creatorProfiles.username}) = lower(${username})`)
    .limit(1);
  if (creator?.status !== "active") return res.status(404).json({ message: "Creator page not found." });

  const id = randomUUID();
  const checkoutAmount = Number(amount).toFixed(2);
  const { orderId, checkoutUrl } = await startSandboxCheckout({ id, amount: checkoutAmount });
  const outcome = await db.transaction(async (tx) => {
    const settings = await readControls(tx, "share");
    if (settings.maintenance || settings.checkoutPolicy !== "open") {
      return { status: 503, message: settings.maintenance ? maintenanceMessage : checkoutMessage };
    }
    const [account] = await tx.select({ status: users.status })
      .from(creatorProfiles)
      .innerJoin(users, eq(creatorProfiles.userId, users.id))
      .where(and(eq(creatorProfiles.id, creator.id), sql`lower(${creatorProfiles.username}) = lower(${username})`))
      .for("update", { of: users });
    if (account?.status !== "active") return { status: 404, message: "Creator page not found." };

    await tx.insert(mockPayments).values({
      id,
      creatorProfileId: creator.id,
      amount: checkoutAmount,
      supporterName: supporterName.trim() || null,
      message: message.trim() || null,
      shurjopayOrderId: orderId,
      expiresAt: sql`now() + interval '30 minutes'`,
    });
    return null;
  });
  if (outcome) return res.status(outcome.status).json({ message: outcome.message });
  return res.status(201).json({ message: "Checkout created.", data: { checkoutUrl } });
});

router.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) {
    return res.status(404).json({ message: "Checkout not found." });
  }
  next();
});

async function readCheckout(id) {
  const [payment] = await db.select({
    amount: mockPayments.amount,
    status: sql`CASE WHEN ${mockPayments.status} = 'pending'
      AND ${mockPayments.expiresAt} <= clock_timestamp() THEN 'expired'
      ELSE ${mockPayments.status} END`,
    username: creatorProfiles.username,
    creatorName: users.fullName,
    shurjopayOrderId: mockPayments.shurjopayOrderId,
  })
    .from(mockPayments)
    .innerJoin(creatorProfiles, eq(mockPayments.creatorProfileId, creatorProfiles.id))
    .innerJoin(users, eq(creatorProfiles.userId, users.id))
    .where(eq(mockPayments.id, id))
    .limit(1);
  return payment;
}

router.post("/:id/shurjopay/verify", async (req, res) => {
  const { id } = req.params;
  const payment = await readCheckout(id);
  if (!payment?.shurjopayOrderId) return res.status(404).json({ message: "ShurjoPay Sandbox checkout not found." });
  if (payment.status === "pending" || payment.status === "expired") {
    const status = await verifySandboxCheckout({ ...payment, id });
    if (status !== "pending") {
      const outcome = await db.transaction(async (tx) => {
        const settings = await readControls(tx, "share");
        if (settings.maintenance) return { status: 503, message: maintenanceMessage };
        if (status === "completed") {
          const [account] = await tx.select({ status: users.status }).from(mockPayments)
            .innerJoin(creatorProfiles, eq(mockPayments.creatorProfileId, creatorProfiles.id))
            .innerJoin(users, eq(creatorProfiles.userId, users.id))
            .where(eq(mockPayments.id, id)).for("update", { of: users });
          if (account?.status !== "active") return { status: 403, message: "This creator is unable to receive support." };
          if (settings.checkoutPolicy !== "open") return { status: 503, message: checkoutMessage };
        }
        await tx.update(mockPayments).set({ status, resolvedAt: sql`clock_timestamp()` }).where(and(
          eq(mockPayments.id, id),
          eq(mockPayments.status, "pending"),
          eq(mockPayments.shurjopayOrderId, payment.shurjopayOrderId),
        ));
        return null;
      });
      if (outcome) return res.status(outcome.status).json({ message: outcome.message });
    }
  }
  const checkout = await readCheckout(id);
  if (!checkout) return res.status(404).json({ message: "Checkout not found." });
  const { shurjopayOrderId, ...data } = checkout;
  return res.json({ message: "Checkout verified.", data });
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SandboxError) return res.status(502).json({ message: error.message });
  console.error("ShurjoPay checkout error:", error.cause?.code ?? error.code ?? error.name);
  return res.status(500).json({ message: "Could not process the checkout. Please try again." });
});

module.exports = router;
