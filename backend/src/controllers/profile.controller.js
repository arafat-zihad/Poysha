const { and, eq, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { mockCheckoutEnabled, mockSupportCount } = require("../config/mock-payments");
const { sandboxEnabled } = require("../services/shurjopay-sandbox");
const { accountActivity, creatorEarnings, creatorProfiles, platformControls, users } = require("../db/schema");
const { parseProfileUpdate, profileRevision, readEditableCreator, writeCreatorProfile } = require("../services/creator-profile");
const { readControls, respondToMaintenance, respondToUnavailableControls } = require("../services/platform-controls");

const updateProfile = async (req, res) => {
  try {
    const { values, error, status, field } = parseProfileUpdate(req.body);
    if (error) return res.status(status ?? 400).json({ message: error, field });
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
      const { username, bio, about, profilePhoto, featuredLink, fullName } = row;
      return {
        username, bio, about, profilePhoto, featuredLink, updatedAt, profileRevision: profileRevision(row),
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
        message: "This username is already taken.", field: "username",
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
        featuredLink: creatorProfiles.featuredLink,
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

function readPublicProfile(username, { legacy = false, hasFeaturedLink = true } = {}) {
  const profile = db
    .select({
      username: creatorProfiles.username,
      bio: legacy ? sql`null::text`.as("bio") : creatorProfiles.bio,
      about: legacy ? sql`${creatorProfiles.bio}`.as("about") : creatorProfiles.about,
      featuredLink: hasFeaturedLink ? creatorProfiles.featuredLink : sql`null::text`.as("featured_link"),
      profilePhoto: creatorProfiles.profilePhoto,
      fullName: users.fullName,
      supporters: sql`((SELECT COUNT(*) FROM ${creatorEarnings}
        WHERE ${creatorEarnings.creatorProfileId} = ${creatorProfiles.id})
        + ${mockCheckoutEnabled ? mockSupportCount : 0})::int`.as("supporters"),
    })
    .from(creatorProfiles)
    .innerJoin(users, eq(creatorProfiles.userId, users.id))
    .where(and(
      eq(platformControls.maintenance, false),
      sql`lower(${creatorProfiles.username}) = lower(${username})`,
      eq(users.status, "active"),
    ))
    .limit(1)
    .as("profile");

  return db
    .select({
      maintenance: platformControls.maintenance,
      checkoutPolicy: platformControls.checkoutPolicy,
      profile: {
        username: profile.username, bio: profile.bio, about: profile.about,
        profilePhoto: profile.profilePhoto, fullName: profile.fullName, supporters: profile.supporters,
        featuredLink: profile.featuredLink,
      },
    })
    .from(platformControls)
    .leftJoinLateral(profile, sql`true`)
    .where(eq(platformControls.id, 1));
}

const getPublicProfile = async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const username = req.params.username;
    const [result] = await readPublicProfile(username).catch((error) => {
      const databaseError = error.cause ?? error;
      if (databaseError.code !== "42703") {
        throw error;
      }
      if (databaseError.message.includes("creator_profiles.featured_link")) {
        return readPublicProfile(username, { hasFeaturedLink: false });
      }
      if (!databaseError.message.includes("creator_profiles.about")) throw error;
      // Older schemas store the public About text in bio.
      return readPublicProfile(username, { legacy: true, hasFeaturedLink: false });
    });

    if (!result) return respondToUnavailableControls(res, new Error("Platform controls are not initialized."));
    if (result.maintenance) return respondToMaintenance(res);
    if (!result.profile) {
      return res.status(404).json({
        message: "Creator page not found.",
      });
    }

    return res.status(200).json({
      message: "Creator page retrieved successfully.",
      data: { ...result.profile, checkoutAvailable: sandboxEnabled, checkoutPaused: result.checkoutPolicy !== "open" },
    });
  } catch (error) {
    // Keep platform failures and maintenance ahead of profile errors on the exceptional path.
    try {
      const { maintenance } = await readControls();
      if (maintenance) return respondToMaintenance(res);
    } catch (controlsError) {
      return respondToUnavailableControls(res, controlsError);
    }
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
