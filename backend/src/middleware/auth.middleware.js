const { and, eq, isNull } = require("drizzle-orm");
const { db } = require("../config/db");
const { creatorProfiles, revokedCreatorSessions, users } = require("../db/schema");

const { creatorSessionToken, readSession } = require("../services/creator-session");

const currentCreatorFields = {
  id: users.id,
  fullName: users.fullName,
  email: users.email,
  role: users.role,
  username: creatorProfiles.username,
  profilePhoto: creatorProfiles.profilePhoto,
  bio: creatorProfiles.bio,
  about: creatorProfiles.about,
  featuredLink: creatorProfiles.featuredLink,
};

async function readAccountForSession(session, includeProfile) {
  const query = db.select({
    userId: users.id, role: users.role, status: users.status, sessionVersion: users.sessionVersion,
    ...(includeProfile && { currentCreator: currentCreatorFields }),
  })
    .from(users)
    .leftJoin(revokedCreatorSessions, eq(revokedCreatorSessions.tokenHash, session.tokenHash));
  if (includeProfile) query.leftJoin(creatorProfiles, eq(users.id, creatorProfiles.userId));
  const [account] = await query
    .where(and(eq(users.id, session.userId), isNull(revokedCreatorSessions.tokenHash)))
    .limit(1);
  return account;
}

async function protectCreator(req, res, next, includeProfile = false) {
  res.set("Cache-Control", "private, no-store");
  const token = creatorSessionToken(req, res);
  if (!token) {
    return res.status(401).json({ message: "Authentication required. Please log in." });
  }

  let session;
  try {
    session = readSession(token, { mobile: res.locals.mobileCreator });
  } catch {
    return res.status(401).json({
      message: "Invalid or expired session. Please log in again.",
    });
  }

  try {
    const account = includeProfile
      ? await readAccountForSession(session, true).catch(() => readAccountForSession(session, false))
      : await readAccountForSession(session, false);
    if (!account || account.role !== "creator") {
      return res.status(401).json({ message: "Account session is no longer valid. Please log in again." });
    }
    if (account.status !== "active") {
      return res.status(403).json({ message: "This account is suspended." });
    }
    if (account.sessionVersion !== session.sessionVersion) {
      return res.status(401).json({ message: "Your session has ended. Please log in again." });
    }
    const { currentCreator, ...user } = account;
    req.user = user;
    req.currentCreator = currentCreator;
  } catch (error) {
    console.error("Session lookup failed:", error.cause?.code ?? error.code ?? error.name);
    return res.status(503).json({ message: "Could not verify your session. Please try again shortly." });
  }
  next();
}

function protect(req, res, next) {
  return protectCreator(req, res, next);
}

function protectWithProfile(req, res, next) {
  return protectCreator(req, res, next, true);
}

module.exports = { protect, protectWithProfile, currentCreatorFields };
