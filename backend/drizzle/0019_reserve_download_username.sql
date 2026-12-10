-- Fail the migration if a creator already owns the new route.
ALTER TABLE "creator_profiles" DROP CONSTRAINT "creator_username_not_reserved";--> statement-breakpoint
ALTER TABLE "creator_profiles" ADD CONSTRAINT "creator_username_not_reserved" CHECK (lower("creator_profiles"."username") NOT IN ('admin', 'login', 'register', 'join', 'download'));
