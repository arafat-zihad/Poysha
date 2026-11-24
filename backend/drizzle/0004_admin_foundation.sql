ALTER TABLE "creator_profiles" ADD CONSTRAINT "creator_username_not_reserved" CHECK (lower("creator_profiles"."username") NOT IN ('admin', 'login', 'register'));--> statement-breakpoint
ALTER TABLE "mock_payments" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "mock_payments" SET "created_at" = "expires_at" - interval '30 minutes';--> statement-breakpoint
ALTER TABLE "mock_payments" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "creator_earnings" DROP CONSTRAINT "creator_earnings_creator_profile_id_creator_profiles_id_fk";--> statement-breakpoint
ALTER TABLE "creator_earnings" ADD CONSTRAINT "creator_earnings_creator_profile_id_creator_profiles_id_fk" FOREIGN KEY ("creator_profile_id") REFERENCES "public"."creator_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "creator_earnings_creator_profile_idx" ON "creator_earnings" USING btree ("creator_profile_id");
