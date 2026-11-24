CREATE TABLE "support_payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"creator_profile_id" bigint NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"currency" varchar(3) NOT NULL,
	"provider" varchar(32) NOT NULL,
	"provider_reference" varchar(128),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"review_after" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "support_payments_amount_check" CHECK ("support_payments"."amount" > 0),
	CONSTRAINT "support_payments_currency_check" CHECK ("support_payments"."currency" = 'BDT'),
	CONSTRAINT "support_payments_state_check" CHECK (
    ("support_payments"."status" = 'pending' AND "support_payments"."provider_reference" IS NULL AND "support_payments"."confirmed_at" IS NULL)
    OR ("support_payments"."status" = 'confirmed' AND "support_payments"."provider_reference" IS NOT NULL AND "support_payments"."confirmed_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "payment_reconciliation" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payment_reconciliation_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"payment_id" uuid NOT NULL,
	"code" varchar(32) NOT NULL,
	"observation_key" varchar(64) NOT NULL,
	"observed_provider" varchar(32) NOT NULL,
	"observed_reference" varchar(128) NOT NULL,
	"observed_amount" numeric(12, 2) NOT NULL,
	"observed_currency" varchar(3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_reconciliation_code_check" CHECK ("payment_reconciliation"."code" IN
    ('amount_mismatch', 'currency_mismatch', 'provider_mismatch', 'duplicate_reference', 'reference_conflict'))
);
--> statement-breakpoint
ALTER TABLE "creator_earnings" ADD COLUMN "payment_id" uuid;--> statement-breakpoint
ALTER TABLE "support_payments" ADD CONSTRAINT "support_payments_creator_profile_id_creator_profiles_id_fk" FOREIGN KEY ("creator_profile_id") REFERENCES "public"."creator_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_reconciliation" ADD CONSTRAINT "payment_reconciliation_payment_id_support_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."support_payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "support_payments_provider_reference_idx" ON "support_payments" USING btree ("provider","provider_reference");--> statement-breakpoint
CREATE INDEX "support_payments_created_idx" ON "support_payments" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "support_payments_creator_created_idx" ON "support_payments" USING btree ("creator_profile_id","created_at","id");--> statement-breakpoint
CREATE INDEX "support_payments_pending_review_idx" ON "support_payments" USING btree ("review_after") WHERE "support_payments"."status" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "payment_reconciliation_observation_idx" ON "payment_reconciliation" USING btree ("payment_id","observation_key");--> statement-breakpoint
CREATE INDEX "payment_reconciliation_payment_id_idx" ON "payment_reconciliation" USING btree ("payment_id","id");--> statement-breakpoint
ALTER TABLE "creator_earnings" ADD CONSTRAINT "creator_earnings_payment_id_support_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."support_payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "creator_earnings_payment_idx" ON "creator_earnings" USING btree ("payment_id");