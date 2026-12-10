const bcrypt = require("bcryptjs");
const { and, eq, lte, sql } = require("drizzle-orm");

const { db } = require("../config/db");
const { reservedUsernames } = require("../config/reserved-usernames");
const { currentCreatorFields } = require("../middleware/auth.middleware");
const { isFrontendRequest } = require("../middleware/frontend-origin");
const { maintenanceMessage, readControls, registrationsMessage } = require("../services/platform-controls");
const { users, creatorProfiles, accountActivity, revokedCreatorSessions } = require("../db/schema");
const { profileRevision } = require("../services/creator-profile");
const { creatorSessionToken, issueSession, readSession, sessionCookieOptions } = require("../services/creator-session");
const { missingAccountPasswordHash } = require("../services/passwords");

function validateUsername(username) {
  if (!username) return { status: 400, message: "Enter a username." };
  if (!/^[a-z0-9_]{1,30}$/.test(username)) {
    return { status: 400, message: "Use up to 30 letters, numbers, or underscores." };
  }
  if (reservedUsernames.has(username)) {
    return { status: 409, message: "This username is reserved by Poysha." };
  }
}

async function usernameExists(username) {
  const [profile] = await db
    .select({ id: creatorProfiles.id })
    .from(creatorProfiles)
    .where(sql`lower(${creatorProfiles.username}) = ${username}`)
    .limit(1);
  return Boolean(profile);
}

const checkUsernameAvailability = async (req, res) => {
  if (!req.platformControls.registrationsOpen) {
    return res.status(503).json({ message: registrationsMessage });
  }
  const username = typeof req.query.user === "string" ? req.query.user.trim().toLowerCase() : "";
  const invalid = validateUsername(username);
  if (invalid) return res.status(invalid.status).json({ message: invalid.message, field: "username" });

  return res.json({ data: { available: !(await usernameExists(username)) } });
};

const register = async (req, res) => {
  try {
    if (!req.platformControls.registrationsOpen) {
      return res.status(503).json({ message: registrationsMessage });
    }
    const { fullName, email, username, password } = req.body ?? {};

    const normalizedName = typeof fullName === "string" ? fullName.trim() : "";
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const normalizedUsername = typeof username === "string" ? username.trim().toLowerCase() : "";

    if (!normalizedName || normalizedName.length > 100) {
      return res.status(400).json({
        message: "Full name must be between 1 and 100 characters.",
        field: "fullName",
      });
    }

    if (normalizedEmail.length > 255 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(normalizedEmail)) {
      return res.status(400).json({ message: "Please provide a valid email address.", field: "email" });
    }

    const invalidUsername = validateUsername(normalizedUsername);
    if (invalidUsername) {
      return res.status(invalidUsername.status).json({ message: invalidUsername.message, field: "username" });
    }

    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        message: "Password must be at least 8 characters and at most 72 bytes.",
        field: "password",
      });
    }

    if (await usernameExists(normalizedUsername)) {
      return res.status(409).json({
        message: "This username is already taken.",
        field: "username",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await db.transaction(async (tx) => {
      const controls = await readControls(tx, "share");
      if (controls.maintenance || !controls.registrationsOpen) {
        return { blocked: controls.maintenance ? maintenanceMessage : registrationsMessage };
      }
      const [newUser] = await tx
        .insert(users)
        .values({
          fullName: normalizedName,
          email: normalizedEmail,
          passwordHash,
          role: "creator",
        })
        .returning({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          role: users.role,
          sessionVersion: users.sessionVersion,
        });

      const [newProfile] = await tx
        .insert(creatorProfiles)
        .values({
          userId: newUser.id,
          username: normalizedUsername,
        })
        .returning({
          username: creatorProfiles.username,
          profilePhoto: creatorProfiles.profilePhoto,
          bio: creatorProfiles.bio,
          about: creatorProfiles.about,
        });

      await tx.insert(accountActivity).values({ userId: newUser.id, action: "account.created" });
      return { user: newUser, profile: newProfile };
    });

    if (result.blocked) return res.status(503).json({ message: result.blocked });
    const { sessionVersion, ...user } = result.user;
    const session = issueSession(res, { ...user, sessionVersion });

    return res.status(201).json({
      message: "Creator account created successfully.",
      data: { user, profile: result.profile, ...session },
    });
  } catch (error) {
    const dbError = error.cause ?? error;

    // Handle duplicate values caused by simultaneous requests
    if (dbError.code === "23505") {
      if (dbError.constraint === "users_email_unique") {
        return res.status(409).json({
          message: "An account with this email already exists.",
          field: "email",
        });
      }

      if (dbError.constraint === "creator_username_unique") {
        return res.status(409).json({
          message: "This username is already taken.",
          field: "username",
        });
      }
    }

    console.error("Registration error:", dbError.code ?? error.name);
    if (dbError.code === "28P01" || dbError.code === "3D000") {
      return res.status(503).json({
        message: "Account registration is temporarily unavailable.",
      });
    }

    return res.status(500).json({
      message: "Something went wrong during registration.",
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail.length > 255 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(401).json({ message: "Invalid email or password." });
    }
    const [user] = await db.select().from(users)
      .where(and(sql`lower(${users.email}) = ${normalizedEmail}`, eq(users.role, "creator")))
      .limit(1);

    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? missingAccountPasswordHash);
    if (!user || !passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password." });
    }
    if (user.status !== "active") {
      return res.status(403).json({ message: "This account is suspended." });
    }

    const account = await db.transaction(async (tx) => {
      const [current] = await tx.select({
        id: users.id, fullName: users.fullName, email: users.email, role: users.role,
        status: users.status, sessionVersion: users.sessionVersion,
      }).from(users).where(eq(users.id, user.id)).for("update");
      if (current?.status !== "active" || current.role !== "creator" ||
          current.sessionVersion !== user.sessionVersion) return null;
      await tx.insert(accountActivity).values({
        userId: current.id, action: "account.signed_in", createdAt: sql`clock_timestamp()`,
      });
      return current;
    });
    if (!account) {
      return res.status(401).json({ message: "Account access changed. Please sign in again." });
    }
    const session = issueSession(res, account);

    return res.status(200).json({
      message: "Login successful.",
      data: {
        ...session,
        id: account.id,
        fullName: account.fullName,
        email: account.email,
        role: account.role,
      },
    });
  } catch (error) {
    const dbError = error.cause ?? error;
    console.error("Login error:", dbError.code ?? error.name);
    if (dbError.code === "28P01" || dbError.code === "3D000") {
      return res.status(503).json({
        message: "Login is temporarily unavailable.",
      });
    }

    return res.status(500).json({
      message: "Something went wrong during login.",
    });
  }
};

const getMe = async (req, res) => {
  try {
    // The session lookup includes these fields on the normal path. If the join
    // failed, checking the session alone preserves the profile endpoint's error.
    const result = req.currentCreator ?? (await db
      .select(currentCreatorFields)
      .from(users)
      .leftJoin(creatorProfiles, eq(users.id, creatorProfiles.userId))
      .where(eq(users.id, req.user.userId))
      .limit(1))[0];

    if (!result) {
      return res.status(404).json({
        message: "User account not found.",
      });
    }

    return res.status(200).json({
      message: "User information retrieved successfully.",
      data: { ...result, ...(result.username && { profileRevision: profileRevision(result) }) },
    });
  } catch (error) {
    console.error("Get current user error:", error);

    return res.status(500).json({
      message: "Something went wrong.",
    });
  }
};

const logout = async (req, res) => {
  const mobile = res.locals.mobileCreator === true;
  if (!mobile && !isFrontendRequest(req)) {
    return res.status(403).json({ message: "This request did not come from Poysha." });
  }
  let session;
  try {
    session = readSession(creatorSessionToken(req, res), { mobile });
  } catch {
    // An expired or invalid token does not need revocation.
  }

  if (session) {
    await db.transaction(async (tx) => {
      await tx.insert(revokedCreatorSessions).values({
        tokenHash: session.tokenHash, expiresAt: session.expiresAt,
      }).onConflictDoNothing();
      await tx.delete(revokedCreatorSessions).where(lte(revokedCreatorSessions.expiresAt, sql`statement_timestamp()`));
    });
  }
  if (!mobile) res.clearCookie("token", sessionCookieOptions());
  return res.status(200).json({ message: "Logged out successfully.", data: null });
};

module.exports = {
  checkUsernameAvailability,
  register,
  login,
  getMe,
  logout,
};
