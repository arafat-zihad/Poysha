CREATE TABLE "platform_controls" (
	"id" integer PRIMARY KEY NOT NULL,
	"registrations_open" boolean DEFAULT true NOT NULL,
	"checkout_policy" varchar(20) DEFAULT 'open' NOT NULL,
	"maintenance" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "platform_controls_singleton" CHECK ("platform_controls"."id" = 1),
	CONSTRAINT "platform_checkout_policy" CHECK ("platform_controls"."checkout_policy" IN ('open', 'finish_pending', 'paused'))
);

--> statement-breakpoint
INSERT INTO "platform_controls" ("id") VALUES (1);
