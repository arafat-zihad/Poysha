ALTER TABLE "creator_earnings" ADD COLUMN "payment_fee_amount" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "mock_payments" ADD COLUMN "payment_fee_amount" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD COLUMN "fee_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "withdrawals" ADD COLUMN "previously_charged_amount" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "creator_earnings" ADD CONSTRAINT "creator_earnings_payment_fee_check" CHECK ("creator_earnings"."payment_fee_amount" >= 0);--> statement-breakpoint
ALTER TABLE "mock_payments" ADD CONSTRAINT "mock_payments_payment_fee_check" CHECK ("mock_payments"."payment_fee_amount" BETWEEN 0 AND "mock_payments"."amount");--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_fee_check" CHECK (
    "withdrawals"."previously_charged_amount" BETWEEN 0 AND "withdrawals"."amount"
    AND ("withdrawals"."fee_amount" IS NULL OR "withdrawals"."fee_amount" = ROUND(("withdrawals"."amount" - "withdrawals"."previously_charged_amount") * 0.025, 2)));
--> statement-breakpoint
-- Identify credits that match the old net calculation. Keep all ledger amounts intact.
UPDATE "creator_earnings" AS credit
SET "payment_fee_amount" = payment."amount" - credit."amount"
FROM "support_payments" AS payment
WHERE credit."payment_id" = payment."id"
  AND credit."creator_profile_id" = payment."creator_profile_id"
  AND payment."status" = 'confirmed'
  AND credit."amount" < payment."amount"
  AND credit."amount" = payment."amount" - ROUND(payment."amount" * 0.025, 2);
--> statement-breakpoint
UPDATE "mock_payments"
SET "payment_fee_amount" = ROUND("amount" * 0.025, 2)
WHERE "status" = 'completed' AND ROUND("amount" * 0.025, 2) > 0;
--> statement-breakpoint
-- Old payouts had no per-credit allocation. Assign their debits to fee-paid
-- available credits first, without touching credits that are still on hold.
WITH fee_paid_credits AS (
  SELECT "creator_profile_id", false AS "simulated", SUM("amount") AS "total"
  FROM "creator_earnings"
  WHERE "status" = 'available' AND "payment_fee_amount" > 0
  GROUP BY "creator_profile_id"
  UNION ALL
  SELECT "creator_profile_id", true, SUM("amount" - "payment_fee_amount")
  FROM "mock_payments"
  WHERE "status" = 'completed' AND "payment_fee_amount" > 0
  GROUP BY "creator_profile_id"
), debits AS (
  SELECT withdrawal."id", withdrawal."amount", credit."total",
    SUM(withdrawal."amount") OVER (
      PARTITION BY withdrawal."creator_profile_id", withdrawal."simulated"
      ORDER BY withdrawal."id" ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ) AS "earlier_amount"
  FROM "withdrawals" AS withdrawal
  JOIN fee_paid_credits AS credit USING ("creator_profile_id", "simulated")
)
UPDATE "withdrawals" AS withdrawal
SET "previously_charged_amount" = LEAST(debits."amount",
  GREATEST(0, debits."total" - COALESCE(debits."earlier_amount", 0)))
FROM debits
WHERE withdrawal."id" = debits."id"
  AND debits."total" > COALESCE(debits."earlier_amount", 0);
