ALTER TABLE "creator_profiles" ADD COLUMN "username_assigned_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "creator_profiles" SET "username_assigned_at" = GREATEST("created_at", "updated_at");
