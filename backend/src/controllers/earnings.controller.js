const { eq, sql } = require("drizzle-orm");

const { db } = require("../config/db");
const { creatorEarnings, creatorProfiles } = require("../db/schema");

const getEarningsSummary = async (req, res) => {
  try {
    const [summary] = await db
      .select({
        pendingAmount: sql`COALESCE(SUM(CASE WHEN ${creatorEarnings.status} = 'pending' THEN ${creatorEarnings.amount} ELSE 0 END), 0)::text`,
        availableAmount: sql`COALESCE(SUM(CASE WHEN ${creatorEarnings.status} = 'available' THEN ${creatorEarnings.amount} ELSE 0 END), 0)::text`,
        paidAmount: sql`COALESCE(SUM(CASE WHEN ${creatorEarnings.status} = 'paid' THEN ${creatorEarnings.amount} ELSE 0 END), 0)::text`,
        totalEarned: sql`COALESCE(SUM(${creatorEarnings.amount}), 0)::text`,
      })
      .from(creatorEarnings)
      .innerJoin(
        creatorProfiles,
        eq(creatorEarnings.creatorProfileId, creatorProfiles.id),
      )
      .where(eq(creatorProfiles.userId, req.user.userId));

    return res.status(200).json({
      message: "Earnings summary retrieved successfully.",
      data: {
        currency: "BDT",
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
