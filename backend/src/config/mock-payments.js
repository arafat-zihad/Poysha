const { sql } = require("drizzle-orm");
const { creatorProfiles, mockPayments } = require("../db/schema");
const { netCreatorCredit } = require("../services/platform-fee");

const mockCheckoutEnabled = process.env.NODE_ENV !== "production" && process.env.ENABLE_MOCK_CHECKOUT === "true";
const completedPayments = sql`FROM ${mockPayments}
  WHERE ${mockPayments.creatorProfileId} = ${creatorProfiles.id}
  AND ${mockPayments.status} = 'completed'`;
const mockSupportCount = mockCheckoutEnabled
  ? sql`(SELECT COUNT(*) ${completedPayments})` : sql`0`;
const mockSupportAmount = mockCheckoutEnabled
  ? sql`(SELECT COALESCE(SUM(${mockPayments.amount}), 0) ${completedPayments})` : sql`0`;
const mockCreatorCredit = mockCheckoutEnabled
  ? sql`(SELECT COALESCE(SUM(${netCreatorCredit(mockPayments.amount)}), 0) ${completedPayments})` : sql`0`;

module.exports = { mockCheckoutEnabled, mockSupportCount, mockSupportAmount, mockCreatorCredit };
