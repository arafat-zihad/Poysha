CREATE TABLE "withdrawals" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "withdrawals_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"request_key" uuid NOT NULL,
	"creator_profile_id" bigint NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"simulated" boolean NOT NULL,
	"status" varchar(10) DEFAULT 'pending' NOT NULL,
	"method" varchar(10) NOT NULL,
	"account" varchar(32) NOT NULL,
	"bank" varchar(100),
	"reference" varchar(100),
	"reviewed_by" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "withdrawals_request_key_unique" UNIQUE("request_key"),
	CONSTRAINT "withdrawals_amount_check" CHECK ("withdrawals"."amount" > 0),
	CONSTRAINT "withdrawals_method_check" CHECK ("withdrawals"."method" IN ('bkash', 'nagad', 'rocket', 'bank')),
	CONSTRAINT "withdrawals_state_check" CHECK (
    ("withdrawals"."status" = 'pending' AND "withdrawals"."reviewed_at" IS NULL AND "withdrawals"."reviewed_by" IS NULL AND "withdrawals"."reference" IS NULL)
    OR ("withdrawals"."status" = 'paid' AND "withdrawals"."reviewed_at" IS NOT NULL AND "withdrawals"."reviewed_by" IS NOT NULL
      AND ("withdrawals"."simulated" OR "withdrawals"."reference" IS NOT NULL)))
);
--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_creator_profile_id_creator_profiles_id_fk" FOREIGN KEY ("creator_profile_id") REFERENCES "public"."creator_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "withdrawals_creator_idx" ON "withdrawals" USING btree ("creator_profile_id","simulated","id");--> statement-breakpoint
CREATE INDEX "withdrawals_status_idx" ON "withdrawals" USING btree ("status","id");--> statement-breakpoint
CREATE UNIQUE INDEX "withdrawals_pending_idx" ON "withdrawals" USING btree ("creator_profile_id","simulated") WHERE "withdrawals"."status" = 'pending';