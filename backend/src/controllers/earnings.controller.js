const { eq, sql } = require("drizzle-orm");

const { db } = require("../config/db");
const { mockCheckoutEnabled, mockSupportCount, mockSupportAmount, mockCreatorCredit } = require("../config/mock-payments");
const { creatorEarnings, creatorProfiles } = require("../db/schema");
const { availableWithdrawalBalance } = require("../services/withdrawals");

const getEarningsSummary = async (req, res) => {
  try {
    const [summary] = await db
      .select({
        pendingAmount: sql`COALESCE(SUM(CASE WHEN ${creatorEarnings.status} = 'pending' THEN ${creatorEarnings.amount} ELSE 0 END), 0)::text`,
        availableAmount: availableWithdrawalBalance(),
        paidAmount: sql`COALESCE(SUM(CASE WHEN ${creatorEarnings.status} = 'paid' THEN ${creatorEarnings.amount} ELSE 0 END), 0)::text`,
        totalEarned: sql`(COALESCE(SUM(${creatorEarnings.amount}), 0) + ${mockCreatorCredit})::text`,
        supporters: sql`COUNT(${creatorEarnings.id})::int`,
        simulatedSupport: sql`${mockSupportAmount}::text`,
        simulatedSupporters: sql`${mockSupportCount}::int`,
      })
      .from(creatorProfiles)
      .leftJoin(
        creatorEarnings,
        eq(creatorEarnings.creatorProfileId, creatorProfiles.id),
      )
      .where(eq(creatorProfiles.userId, req.user.userId))
      .groupBy(creatorProfiles.id);

    return res.status(200).json({
      message: "Earnings summary retrieved successfully.",
      data: {
        currency: "BDT",
        mockCheckoutEnabled,
        pendingAmount: "0",
        availableAmount: "0",
        paidAmount: "0",
        totalEarned: "0",
        supporters: 0,
        simulatedSupport: "0",
        simulatedSupporters: 0,
        ...summary,
      },
    });
  } catch (error) {
    console.error("Get earnings summary error:", error);

    return res.status(500).json({
      message: "Something went wrong while retrieving earnings.",
    });
  }
};

module.exports = {
  getEarningsSummary,
};
