const { and, eq, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { mockCheckoutEnabled, mockSupportCount } = require("../config/mock-payments");
const { sandboxEnabled } = require("../services/shurjopay-sandbox");
const { accountActivity, creatorEarnings, creatorProfiles, users } = require("../db/schema");
const { parseProfileUpdate, profileRevision, readEditableCreator, writeCreatorProfile } = require("../services/creator-profile");

const updateProfile = async (req, res) => {
  try {
    const { values, error, status } = parseProfileUpdate(req.body);
    if (error) return res.status(status ?? 400).json({ message: error });
    const userId = req.user.userId;
    const updatedProfile = await db.transaction(async (tx) => {
      const account = await readEditableCreator(tx, userId, { lock: true });
      if (!account) return;
      if (account.status === "suspended") return "suspended";
      if (account.sessionVersion !== req.user.sessionVersion) return "session_ended";
      if (req.body?.profileRevision !== undefined && req.body.profileRevision !== profileRevision(account)) {
        return "conflict";
      }
      const { row, changed, renamed, updatedAt } = await writeCreatorProfile(tx, userId, account, values);
      if (changed.length) {
        await tx.insert(accountActivity).values({
          userId,
          action: renamed ? "profile.username_changed" : "profile.updated",
          createdAt: sql`clock_timestamp()`,
        });
      }
      const { username, bio, about, profilePhoto, fullName } = row;
      return {
        username, bio, about, profilePhoto, updatedAt, profileRevision: profileRevision(row),
        ...(values.fullName !== undefined && { fullName }),
      };
    });

    if (updatedProfile === "suspended") {
      return res.status(403).json({ message: "This account is suspended." });
    }
    if (updatedProfile === "session_ended") {
      return res.status(401).json({ message: "Your session has ended. Please log in again." });
    }
    if (updatedProfile === "conflict") {
      return res.status(412).json({ message: "This profile changed while you were editing. Reload it before saving." });
    }

    if (!updatedProfile) {
      return res.status(404).json({
        message: "Creator profile not found.",
      });
    }

    return res.status(200).json({
      message: "Profile updated successfully.",
      data: updatedProfile,
    });
  } catch (error) {
    const databaseCode = error.cause?.code ?? error.code;
    if (databaseCode === "23505") {
      return res.status(409).json({
        message: "This username is already taken.",
      });
    }

    console.error("Update profile error:", databaseCode ?? error.name);
    return res.status(500).json({
      message: "Something went wrong while updating your profile.",
    });
  }
};

const getProfile = async (req, res) => {
  try {
    const [profile] = await db
      .select({
        username: creatorProfiles.username,
        bio: creatorProfiles.bio,
        about: creatorProfiles.about,
        profilePhoto: creatorProfiles.profilePhoto,
      })
      .from(creatorProfiles)
      .where(eq(creatorProfiles.userId, req.user.userId))
      .limit(1);

    if (!profile) {
      return res.status(404).json({
        message: "Creator profile not found.",
      });
    }

    return res.status(200).json({
      message: "Profile retrieved successfully.",
      data: profile,
    });
  } catch (error) {
    console.error("Get profile error:", error);

    return res.status(500).json({
      message: "Something went wrong.",
    });
  }
};

function readPublicProfile(username, { legacy = false } = {}) {
  return db
      .select({
        username: creatorProfiles.username,
        bio: legacy ? sql`null::text` : creatorProfiles.bio,
        about: legacy ? creatorProfiles.bio : creatorProfiles.about,
        profilePhoto: creatorProfiles.profilePhoto,
        fullName: users.fullName,
        supporters: sql`(COUNT(${creatorEarnings.id}) + ${mockCheckoutEnabled ? mockSupportCount : 0})::int`,
      })
      .from(creatorProfiles)
      .innerJoin(users, eq(creatorProfiles.userId, users.id))
      .leftJoin(
        creatorEarnings,
        eq(creatorEarnings.creatorProfileId, creatorProfiles.id),
      )
      .where(and(
        sql`lower(${creatorProfiles.username}) = lower(${username})`,
        eq(users.status, "active"),
      ))
      .groupBy(creatorProfiles.id, users.fullName)
      .limit(1);
}

const getPublicProfile = async (req, res) => {
  try {
    const username = req.params.username;
    const [profile] = await readPublicProfile(username).catch((error) => {
      const databaseError = error.cause ?? error;
      if (databaseError.code !== "42703" || !databaseError.message.includes("creator_profiles.about")) {
        throw error;
      }
      // Older schemas store the public About text in bio.
      return readPublicProfile(username, { legacy: true });
    });

    if (!profile) {
      return res.status(404).json({
        message: "Creator page not found.",
      });
    }

    return res.status(200).json({
      message: "Creator page retrieved successfully.",
      data: { ...profile, checkoutAvailable: sandboxEnabled, checkoutPaused: req.platformControls.checkoutPolicy !== "open" },
    });
  } catch (error) {
    console.error("Get public profile error:", error);

    return res.status(500).json({
      message: "Something went wrong while loading this creator page.",
    });
  }
};

module.exports = {
  updateProfile,
  getProfile,
  getPublicProfile,
};
