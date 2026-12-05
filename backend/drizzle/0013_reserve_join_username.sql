-- Fail if a creator already owns the route so the account can be resolved before deployment.
ALTER TABLE "creator_profiles"
  DROP CONSTRAINT "creator_username_not_reserved",
  ADD CONSTRAINT "creator_username_not_reserved" CHECK (lower("creator_profiles"."username") NOT IN ('admin', 'login', 'register', 'join'));
