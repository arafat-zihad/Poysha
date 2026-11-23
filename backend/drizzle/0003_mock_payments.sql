CREATE TABLE "mock_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creator_profile_id" bigint NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"supporter_name" varchar(80),
	"message" varchar(300),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "mock_payments_amount_check" CHECK ("mock_payments"."amount" > 0),
	CONSTRAINT "mock_payments_status_check" CHECK ("mock_payments"."status" IN ('pending', 'completed', 'cancelled'))
);
--> statement-breakpoint
ALTER TABLE "mock_payments" ADD CONSTRAINT "mock_payments_creator_profile_id_creator_profiles_id_fk" FOREIGN KEY ("creator_profile_id") REFERENCES "public"."creator_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mock_payments_creator_status_idx" ON "mock_payments" USING btree ("creator_profile_id","status");