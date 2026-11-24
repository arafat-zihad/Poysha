-- Adjust unpaid credits only when the ledger still holds the full captured amount.
UPDATE "creator_earnings" AS credit
SET "amount" = payment."amount" - ROUND(payment."amount" * 0.025, 2)
FROM "support_payments" AS payment
WHERE credit."payment_id" = payment."id"
  AND credit."creator_profile_id" = payment."creator_profile_id"
  AND credit."status" IN ('pending', 'available')
  AND payment."status" = 'confirmed'
  AND credit."amount" = payment."amount";
