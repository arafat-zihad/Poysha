const { eq, sql } = require("drizzle-orm");

const { db } = require("../config/db");
const { mockCheckoutEnabled, mockSupportCount, mockSupportAmount, mockCreatorCredit } = require("../config/mock-payments");
const { creatorEarnings, creatorProfiles } = require("../db/schema");
const { availableWithdrawalBalance, paidWithdrawalBalance } = require("../services/withdrawals");

const supportersPageSize = 20;

async function getCreatorSupporters(req, res) {
  const queryPage = req.query.page;
  const page = typeof queryPage === "string" && /^\d+$/.test(queryPage) ? Number(queryPage) : NaN;
  const offset = queryPage === undefined ? 0 : (page - 1) * supportersPageSize;
  if (!Number.isSafeInteger(offset) || offset < 0) {
    return res.status(400).json({ message: "Choose a valid page of supporters." });
  }

  try {
    const verifiedSupport = sql`
      SELECT payment.id, 'verified' AS source, payment.amount, payment.confirmed_at AS completed_at,
             payment.confirmed_at AS sort_at, NULL::text AS name, NULL::text AS comment
      FROM support_payments AS payment
      WHERE payment.creator_profile_id = (SELECT id FROM creator) AND payment.status = 'confirmed'
    `;
    // A row below the requested window in its own source cannot enter the merged window.
    const perSourceLimit = sql`${offset}::bigint + ${supportersPageSize + 1}::bigint`;
    const { rows } = await db.execute(sql`
      WITH creator AS (
        SELECT id FROM creator_profiles WHERE user_id = ${req.user.userId}
      ), support AS (
        ${mockCheckoutEnabled ? sql`
          (${verifiedSupport} ORDER BY payment.confirmed_at DESC, payment.id DESC LIMIT ${perSourceLimit})
          UNION ALL
          (SELECT payment.id, 'mock', payment.amount, payment.resolved_at,
                  COALESCE(payment.resolved_at, payment.created_at) AS sort_at, payment.supporter_name, payment.message
           FROM mock_payments AS payment
           WHERE payment.creator_profile_id = (SELECT id FROM creator) AND payment.status = 'completed'
           ORDER BY sort_at DESC, payment.id DESC LIMIT ${perSourceLimit})
        ` : verifiedSupport}
      )
      SELECT md5(source || id::text) AS id, amount::text, completed_at AS "completedAt", name, comment
      FROM support
      ORDER BY sort_at DESC, source DESC, support.id DESC
      LIMIT ${supportersPageSize + 1} OFFSET ${offset}
    `);
    return res.json({
      data: {
        rows: rows.slice(0, supportersPageSize),
        hasNext: rows.length > supportersPageSize,
        offset,
      },
    });
  } catch (error) {
    console.error("Creator supporters unavailable:", error.cause?.code ?? error.code ?? error.name);
    return res.status(503).json({ message: "Could not load your supporters. Try again shortly." });
  }
}

const getEarningsSummary = async (req, res) => {
  try {
    const [summary] = await db
      .select({
        pendingAmount: sql`COALESCE(SUM(CASE WHEN ${creatorEarnings.status} = 'pending' THEN ${creatorEarnings.amount} ELSE 0 END), 0)::text`,
        availableAmount: availableWithdrawalBalance(),
        paidAmount: paidWithdrawalBalance(),
        totalEarned: sql`(COALESCE(SUM(${creatorEarnings.amount}), 0) + ${mockCreatorCredit})::text`,
        supporters: sql`COUNT(${creatorEarnings.id})::int`,
        simulatedSupport: sql`${mockCheckoutEnabled ? mockSupportAmount : 0}::text`,
        simulatedSupporters: sql`${mockCheckoutEnabled ? mockSupportCount : 0}::int`,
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
  getCreatorSupporters,
  getEarningsSummary,
};
