CREATE TABLE "revoked_creator_sessions" (
	"token_hash" varchar(64) PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_attempts" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "revoked_creator_sessions_expiry_idx" ON "revoked_creator_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "auth_attempts_expiry_idx" ON "auth_attempts" USING btree ("expires_at");