const { eq } = require("drizzle-orm");
const { db } = require("../config/db");
const { reservedUsernames } = require("../config/reserved-usernames");
const { creatorProfiles } = require("../db/schema");
const { readCreatorAnalytics } = require("../services/chokh-analytics");

async function getCreatorAnalytics(req, res) {
  res.set("Cache-Control", "private, no-store");

  try {
    const [profile] = await db
      .select({
        id: creatorProfiles.id,
        username: creatorProfiles.username,
        usernameAssignedAt: creatorProfiles.usernameAssignedAt,
      })
      .from(creatorProfiles)
      .where(eq(creatorProfiles.userId, req.user.userId))
      .limit(1);

    if (!profile) {
      return res.status(404).json({ message: "Creator profile not found." });
    }
    if (reservedUsernames.has(profile.username.toLowerCase())) {
      return res.status(409).json({ message: "Your username conflicts with a Poysha page. Contact support to change it." });
    }

    if (![process.env.NEXT_PUBLIC_CHOKH_URL, process.env.NEXT_PUBLIC_CHOKH_SITE_ID, process.env.CHOKH_API_KEY]
      .every((value) => value?.trim())) {
      return res.status(503).json({ message: "Creator analytics is not configured yet. Contact Poysha support." });
    }

    const data = await readCreatorAnalytics(profile);
    if (!data) {
      return res.status(503).json({ message: "Creator analytics is temporarily unavailable." });
    }

    return res.json({ message: "Creator analytics retrieved successfully.", data });
  } catch (error) {
    const databaseCode = error.cause?.code ?? error.code;
    console.error("Get creator analytics failed:", databaseCode ?? error.name);
    if (databaseCode === "42703") {
      return res.status(503).json({ message: "Creator analytics needs a database update. Contact Poysha support." });
    }
    return res.status(503).json({ message: "Could not load creator analytics. Try again shortly." });
  }
}

module.exports = { getCreatorAnalytics };
