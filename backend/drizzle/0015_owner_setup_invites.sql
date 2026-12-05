CREATE TABLE "owner_setup_invites" (
	"id" integer PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"encrypted_totp_secret" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "owner_setup_invites_singleton" CHECK ("owner_setup_invites"."id" = 1)
);
