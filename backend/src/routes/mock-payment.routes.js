const express = require("express");
const { and, eq, gt, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { mockCheckoutEnabled } = require("../config/mock-payments");
const { creatorProfiles, mockPayments, users } = require("../db/schema");

const router = express.Router();
const checkoutLifetime = 30 * 60 * 1000;

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!mockCheckoutEnabled) {
    return res.status(404).json({ message: "Test checkout is unavailable." });
  }
  next();
});

router.post("/", async (req, res) => {
  const { username, amount, supporterName = "", message = "", agreed } = req.body ?? {};
  if (typeof username !== "string" || !/^[a-z0-9_]{1,30}$/i.test(username) ||
      typeof amount !== "string" || !/^\d{1,10}(?:\.\d{1,2})?$/.test(amount) ||
      Number(amount) <= 0 || typeof supporterName !== "string" || supporterName.length > 80 ||
      typeof message !== "string" || message.length > 300 || agreed !== true) {
    return res.status(400).json({ message: "Enter a valid support amount and accept the terms to continue." });
  }

  const [creator] = await db.select({ id: creatorProfiles.id })
    .from(creatorProfiles)
    .where(sql`lower(${creatorProfiles.username}) = lower(${username})`)
    .limit(1);
  if (!creator) return res.status(404).json({ message: "Creator page not found." });

  const [payment] = await db.insert(mockPayments).values({
    creatorProfileId: creator.id,
    amount,
    supporterName: supporterName.trim() || null,
    message: message.trim() || null,
    expiresAt: new Date(Date.now() + checkoutLifetime),
  }).returning({ id: mockPayments.id });
  return res.status(201).json({ message: "Test checkout created.", data: payment });
});

router.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) {
    return res.status(404).json({ message: "Test checkout not found." });
  }
  next();
});

async function showCheckout(req, res) {
  const [payment] = await db.select({
    amount: mockPayments.amount,
    status: sql`CASE WHEN ${mockPayments.status} = 'pending'
      AND ${mockPayments.expiresAt} <= clock_timestamp() THEN 'expired'
      ELSE ${mockPayments.status} END`,
    username: creatorProfiles.username,
    creatorName: users.fullName,
  })
    .from(mockPayments)
    .innerJoin(creatorProfiles, eq(mockPayments.creatorProfileId, creatorProfiles.id))
    .innerJoin(users, eq(creatorProfiles.userId, users.id))
    .where(eq(mockPayments.id, req.params.id))
    .limit(1);
  if (!payment) return res.status(404).json({ message: "Test checkout not found." });
  return res.json({ message: "Test checkout retrieved.", data: payment });
}

router.get("/:id", showCheckout);

router.post("/:id", async (req, res) => {
  const { action } = req.body ?? {};
  if (action !== "pay" && action !== "cancel") {
    return res.status(400).json({ message: "Choose to simulate payment or cancel." });
  }
  // Only the first valid transition wins. Completed rows are the source for simulated earnings.
  await db.update(mockPayments)
    .set({ status: action === "pay" ? "completed" : "cancelled" })
    .where(and(
      eq(mockPayments.id, req.params.id),
      eq(mockPayments.status, "pending"),
      gt(mockPayments.expiresAt, sql`clock_timestamp()`),
    ));
  return showCheckout(req, res);
});

router.use((error, req, res, next) => {
  console.error("Mock checkout error:", error.cause?.code ?? error.code ?? error.name);
  if (res.headersSent) return next(error);
  return res.status(500).json({ message: "Could not process the test checkout. Please try again." });
});

module.exports = router;
