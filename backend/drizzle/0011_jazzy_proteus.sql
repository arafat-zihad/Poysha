-- The public About section previously displayed the bio column.
-- A database that has already received this profile repair can run the journal normally.
DO $migration$
BEGIN
  LOCK TABLE "public"."creator_profiles" IN ACCESS EXCLUSIVE MODE;
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.creator_profiles'::regclass
      AND attname = 'about' AND NOT attisdropped
  ) THEN
    ALTER TABLE "public"."creator_profiles" RENAME COLUMN "bio" TO "about";
    ALTER TABLE "public"."creator_profiles" ALTER COLUMN "about" TYPE varchar(2000);
    ALTER TABLE "public"."creator_profiles" ADD COLUMN "bio" varchar(300);
  END IF;
END;
$migration$;
