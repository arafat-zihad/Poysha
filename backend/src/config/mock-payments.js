const { sql } = require("drizzle-orm");
const { creatorProfiles, mockPayments } = require("../db/schema");

const mockCheckoutEnabled = process.env.NODE_ENV !== "production" && process.env.ENABLE_MOCK_CHECKOUT === "true";
const completedPayments = sql`FROM ${mockPayments}
  WHERE ${mockPayments.creatorProfileId} = ${creatorProfiles.id}
  AND ${mockPayments.status} = 'completed'`;
const mockSupportCount = sql`(SELECT COUNT(*) ${completedPayments})`;
const mockSupportAmount = sql`(SELECT COALESCE(SUM(${mockPayments.amount}), 0) ${completedPayments})`;
const netPayment = sql`${mockPayments.amount} - ${mockPayments.paymentFeeAmount}`;
const mockCreatorCredit = mockCheckoutEnabled
  ? sql`(SELECT COALESCE(SUM(${netPayment}), 0) ${completedPayments})` : sql`0`;
module.exports = { mockCheckoutEnabled, mockSupportCount, mockSupportAmount, mockCreatorCredit };
