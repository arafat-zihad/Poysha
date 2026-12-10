const { createHash } = require("node:crypto");
const { and, eq, sql } = require("drizzle-orm");
const { reservedUsernames } = require("../config/reserved-usernames");
const { creatorProfiles, users } = require("../db/schema");

const fields = ["fullName", "username", "bio", "about", "profilePhoto", "featuredLink"];
const editableFields = {
  fullName: users.fullName, username: creatorProfiles.username, bio: creatorProfiles.bio,
  about: creatorProfiles.about, profilePhoto: creatorProfiles.profilePhoto, email: users.email,
  featuredLink: creatorProfiles.featuredLink,
};
const ownerProfileActions = [
  "creator.profile_updated", "creator.username_changed", "creator.email_changed",
];

function parseProfileUpdate(body, { allowEmail = false } = {}) {
  const { fullName, username, bio, about, profilePhoto, featuredLink, email } = body ?? {};
  if (fullName !== undefined && (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 100)) {
    return { error: "Full name must be between 1 and 100 characters." };
  }
  if (username !== undefined && (typeof username !== "string" || !/^[a-zA-Z0-9_]{1,30}$/.test(username.trim()))) {
    return { error: "Username must contain only letters, numbers, and underscores (maximum 30 characters)." };
  }
  if (username !== undefined && reservedUsernames.has(username.trim().toLowerCase())) {
    return { error: "This username is reserved by Poysha.", status: 409 };
  }
  if (bio !== undefined && bio !== null && (typeof bio !== "string" || bio.length > 300)) {
    return { error: "Bio must be 300 characters or fewer." };
  }
  if (about !== undefined && about !== null && (typeof about !== "string" || about.length > 2000)) {
    return { error: "About must be 2000 characters or fewer." };
  }
  let link = null;
  if (featuredLink !== undefined && featuredLink !== null) {
    const linkError = { error: "Enter a valid HTTP or HTTPS link (maximum 2048 characters).", field: "featuredLink" };
    if (typeof featuredLink !== "string" || featuredLink.trim().length > 2048) return linkError;
    if (featuredLink.trim()) {
      try {
        const url = new URL(featuredLink.trim());
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.href.length > 2048) {
          return linkError;
        }
        link = url.href;
      } catch {
        return linkError;
      }
    }
  }
  if (profilePhoto !== undefined && profilePhoto !== null) {
    if (typeof profilePhoto !== "string") return { error: "Invalid profile photo URL." };
    if (profilePhoto.startsWith("data:")) {
      const encoded = profilePhoto.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/)?.[1];
      const jpeg = encoded && encoded.length <= 80_000 && encoded.length % 4 === 0
        ? Buffer.from(encoded, "base64") : null;
      if (!jpeg || jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 ||
          jpeg[2] !== 0xff || jpeg.readUInt16BE(jpeg.length - 2) !== 0xffd9) {
        return { error: "Invalid or oversized profile photo." };
      }
    } else {
      try {
        if (!["http:", "https:"].includes(new URL(profilePhoto).protocol)) throw new Error();
      } catch {
        return { error: "Please provide a valid profile photo URL." };
      }
    }
  }
  if (allowEmail && email !== undefined && (typeof email !== "string" ||
      email.trim().length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
    return { error: "Please provide a valid email address." };
  }

  const values = {};
  if (fullName !== undefined) values.fullName = fullName.trim();
  if (username !== undefined) values.username = username.trim().toLowerCase();
  if (bio !== undefined) values.bio = bio?.trim() || null;
  if (about !== undefined) values.about = about?.trim() || null;
  if (featuredLink !== undefined) values.featuredLink = link;
  if (profilePhoto !== undefined) values.profilePhoto = profilePhoto;
  if (allowEmail && email !== undefined) values.email = email.trim().toLowerCase();
  return Object.keys(values).length ? { values } : { error: "Provide at least one profile field to update." };
}

function profileRevision(profile) {
  return createHash("sha256").update(JSON.stringify([...fields, "email"].map((field) => profile[field]))).digest("hex");
}

async function readEditableCreator(connection, id, { lock = false } = {}) {
  const query = connection.select({
    ...editableFields, status: users.status, sessionVersion: users.sessionVersion,
    updatedAt: creatorProfiles.updatedAt,
  }).from(users)
    .innerJoin(creatorProfiles, eq(creatorProfiles.userId, users.id))
    .where(and(eq(users.id, id), eq(users.role, "creator")));
  const [account] = await (lock ? query.for("update", { of: users }) : query);
  return account;
}

async function writeCreatorProfile(tx, id, current, values) {
  const changed = Object.keys(values).filter((field) => values[field] !== current[field]);
  const updatedAt = changed.length ? new Date() : current.updatedAt;
  const profileValues = {};
  for (const field of ["username", "bio", "about", "profilePhoto", "featuredLink"]) {
    if (changed.includes(field)) profileValues[field] = values[field];
  }
  const renamed = changed.includes("username") && current.username.toLowerCase() !== values.username;
  if (changed.some((field) => field !== "email")) {
    await tx.update(creatorProfiles).set({
      ...profileValues, updatedAt,
      ...(renamed && { usernameAssignedAt: sql`clock_timestamp()` }),
    }).where(eq(creatorProfiles.userId, id));
  }
  const emailChanged = changed.includes("email");
  if (changed.includes("fullName") || emailChanged) {
    await tx.update(users).set({
      updatedAt,
      ...(changed.includes("fullName") && { fullName: values.fullName }),
      ...(emailChanged && { email: values.email, sessionVersion: sql`${users.sessionVersion} + 1` }),
    }).where(eq(users.id, id));
  }
  const row = Object.fromEntries([...fields, "email"].map((field) =>
    [field, Object.hasOwn(values, field) ? values[field] : current[field]]));
  return { row, changed, renamed, emailChanged, updatedAt };
}

module.exports = { parseProfileUpdate, profileRevision, readEditableCreator, writeCreatorProfile, ownerProfileActions };
