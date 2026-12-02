const { createHmac, randomInt } = require("node:crypto");
const { lte, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { authAttempts } = require("../db/schema");

async function allowAuthAttempt(scope, identity, limit, seconds) {
  const key = createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify([scope, identity])).digest("hex");
  const expiry = sql`statement_timestamp() + make_interval(secs => ${seconds})`;
  const expired = lte(authAttempts.expiresAt, sql`statement_timestamp()`);
  if (randomInt(100) === 0) await db.delete(authAttempts).where(expired);

  const [attempt] = await db.insert(authAttempts).values({ key, count: 1, expiresAt: expiry })
    .onConflictDoUpdate({
      target: authAttempts.key,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${authAttempts.count} + 1 END`,
        expiresAt: sql`CASE WHEN ${expired} THEN ${expiry} ELSE ${authAttempts.expiresAt} END`,
      },
      setWhere: sql`${expired} OR ${authAttempts.count} < ${limit}`,
    })
    .returning({ count: authAttempts.count });
  return Boolean(attempt);
}

function limitAuthAttempts(scope, limit, seconds) {
  return async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    let allowed;
    try {
      allowed = await allowAuthAttempt(scope, req.ip, limit, seconds);
    } catch (error) {
      console.error("Authentication rate limiter unavailable:", error.cause?.code ?? error.code ?? error.name);
      return res.status(503).json({ message: "Authentication is temporarily unavailable. Please try again shortly." });
    }
    if (allowed) return next();
    return res.status(429).set("Retry-After", String(seconds))
      .json({ message: "Too many attempts. Please try again shortly." });
  };
}

module.exports = { allowAuthAttempt, limitAuthAttempts };
