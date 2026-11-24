ALTER TABLE "users" ADD COLUMN "session_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "admin_audit_target_created_idx" ON "admin_audit_logs" USING btree ("target_user_id","created_at");--> statement-breakpoint
CREATE INDEX "account_activity_user_created_idx" ON "account_activity" USING btree ("user_id","created_at");--> statement-breakpoint
INSERT INTO "account_activity" ("user_id", "action", "created_at")
SELECT "users"."id", 'account.created', "users"."created_at"
FROM "users"
WHERE "users"."role" = 'creator'
  AND NOT EXISTS (
    SELECT 1 FROM "account_activity"
    WHERE "account_activity"."user_id" = "users"."id" AND "action" = 'account.created'
  );
