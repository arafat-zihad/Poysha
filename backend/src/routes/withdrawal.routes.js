const express = require("express");
const { protect } = require("../middleware/auth.middleware");
const { isFrontendRequest } = require("../middleware/frontend-origin");
const { parseWithdrawal, readCreatorWithdrawals, requestWithdrawal } = require("../services/withdrawals");

const router = express.Router();
router.use(protect);

router.get("/", async (req, res) => {
  const before = Number(req.query.before);
  const data = await readCreatorWithdrawals(req.user.userId, Number.isSafeInteger(before) && before > 0 ? before : undefined);
  if (!data) return res.status(404).json({ message: "Creator profile not found." });
  return res.json({ data });
});

router.post("/", async (req, res) => {
  if (!isFrontendRequest(req)) {
    return res.status(403).json({ message: "This request did not come from Poysha." });
  }
  const input = parseWithdrawal(req.body);
  if (!input) return res.status(400).json({ message: "Enter a valid amount and payout destination." });
  const result = await requestWithdrawal(req.user, input);
  if (typeof result !== "string") return res.json({ data: result });
  const failures = {
    missing: [404, "Creator profile not found."],
    suspended: [403, "This account is suspended."],
    session: [401, "Please log in again."],
    conflict: [409, "This request has already been used. Refresh and try again."],
    pending: [409, "A withdrawal is already pending approval."],
    balance: [409, "That amount exceeds your available balance."],
  };
  const [status, message] = failures[result];
  return res.status(status).json({ message });
});

router.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  console.error("Withdrawal request failed:", error.cause?.code ?? error.code ?? error.name);
  return res.status(503).json({ message: "Withdrawals are temporarily unavailable." });
});

module.exports = router;
