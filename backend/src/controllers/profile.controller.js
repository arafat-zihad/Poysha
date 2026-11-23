const { eq, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { reservedUsernames } = require("../config/reserved-usernames");
const { creatorEarnings, creatorProfiles } = require("../db/schema");

const updateProfile = async (req, res) => {
  try {
    const { username, bio, profilePhoto } = req.body ?? {};
    const userId = req.user.userId;

    // Validate username
    if (username !== undefined) {
      if (
        typeof username !== "string" ||
        !/^[a-zA-Z0-9_]{1,30}$/.test(username.trim())
      ) {
        return res.status(400).json({
          message:
            "Username must contain only letters, numbers, and underscores (maximum 30 characters).",
        });
      }
    }

    // Validate bio
    if (bio !== undefined && bio !== null) {
      if (typeof bio !== "string" || bio.length > 300) {
        return res.status(400).json({
          message: "Bio must be 300 characters or fewer.",
        });
      }
    }

    // Validate profile photo URL
    if (profilePhoto !== undefined && profilePhoto !== null) {
      if (typeof profilePhoto !== "string") {
        return res.status(400).json({
          message: "Invalid profile photo URL.",
        });
      }

      try {
        const url = new URL(profilePhoto);

        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Invalid protocol");
        }
      } catch {
        return res.status(400).json({
          message: "Please provide a valid profile photo URL.",
        });
      }
    }

    // Build update object using only supplied fields
    const updates = {};

    if (username !== undefined) {
      updates.username = username.trim().toLowerCase();
      if (reservedUsernames.has(updates.username)) {
        return res.status(409).json({ message: "This username is reserved by Poysha." });
      }
      updates.usernameAssignedAt = sql`CASE
        WHEN lower(${creatorProfiles.username}) = ${updates.username}
          THEN ${creatorProfiles.usernameAssignedAt}
        ELSE clock_timestamp()
      END`;
    }

    if (bio !== undefined) {
      updates.bio = bio?.trim() || null;
    }

    if (profilePhoto !== undefined) {
      updates.profilePhoto = profilePhoto;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "Provide at least one profile field to update.",
      });
    }

    updates.updatedAt = new Date();

    const [updatedProfile] = await db
      .update(creatorProfiles)
      .set(updates)
      .where(eq(creatorProfiles.userId, userId))
      .returning({
        username: creatorProfiles.username,
        bio: creatorProfiles.bio,
        profilePhoto: creatorProfiles.profilePhoto,
        updatedAt: creatorProfiles.updatedAt,
      });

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
    console.error("Update profile error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        message: "This username is already taken.",
      });
    }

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

const getPublicProfile = async (req, res) => {
  try {
    const [profile] = await db
      .select({
        username: creatorProfiles.username,
        bio: creatorProfiles.bio,
        profilePhoto: creatorProfiles.profilePhoto,
        supporters: sql`COUNT(${creatorEarnings.id})::int`,
      })
      .from(creatorProfiles)
      .leftJoin(
        creatorEarnings,
        eq(creatorEarnings.creatorProfileId, creatorProfiles.id),
      )
      .where(sql`lower(${creatorProfiles.username}) = lower(${req.params.username})`)
      .groupBy(
        creatorProfiles.id,
        creatorProfiles.username,
        creatorProfiles.bio,
        creatorProfiles.profilePhoto,
      )
      .limit(1);

    if (!profile) {
      return res.status(404).json({
        message: "Creator page not found.",
      });
    }

    return res.status(200).json({
      message: "Creator page retrieved successfully.",
      data: profile,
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
