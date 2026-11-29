const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { eq, sql } = require("drizzle-orm");

const { db } = require("../config/db");
const { reservedUsernames } = require("../config/reserved-usernames");
const { maintenanceMessage, readControls, registrationsMessage } = require("../services/platform-controls");
const { users, creatorProfiles, accountActivity } = require("../db/schema");
const { profileRevision } = require("../services/creator-profile");

const setSessionCookie = (res, user) => {
  const token = jwt.sign(
    {
      userId: user.id,
      sessionVersion: user.sessionVersion,
    },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "7d" },
  );

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
};

const register = async (req, res) => {
  try {
    if (!req.platformControls.registrationsOpen) {
      return res.status(503).json({ message: registrationsMessage });
    }
    const { fullName, email, username, password } = req.body ?? {};

    if (
      typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof username !== "string" ||
      typeof password !== "string" ||
      !fullName.trim() ||
      !email.trim() ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Full name, email, username, and password are required.",
      });
    }

    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    if (normalizedName.length > 100) {
      return res.status(400).json({
        message: "Full name must be between 1 and 100 characters.",
      });
    }

    if (
      normalizedEmail.length > 255 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    if (!/^[a-zA-Z0-9_]{1,30}$/.test(normalizedUsername)) {
      return res.status(400).json({
        message:
          "Username must contain only letters, numbers, and underscores (maximum 30 characters).",
      });
    }

    if (reservedUsernames.has(normalizedUsername)) {
      return res.status(409).json({ message: "This username is reserved by Poysha." });
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        message: "Password must be at least 8 characters and at most 72 bytes.",
      });
    }

    // 2. Check whether email already exists
    const existingEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (existingEmail.length > 0) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    // 3. Check whether username already exists
    const existingUsername = await db
      .select({ id: creatorProfiles.id })
      .from(creatorProfiles)
      .where(sql`lower(${creatorProfiles.username}) = ${normalizedUsername}`)
      .limit(1);

    if (existingUsername.length > 0) {
      return res.status(409).json({
        message: "This username is already taken.",
      });
    }

    // 4. Hash the password
    const passwordHash = await bcrypt.hash(password, 12);

    // 5. Create user and creator profile in one transaction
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
    setSessionCookie(res, { ...user, sessionVersion });

    // 6. Send successful response
    return res.status(201).json({
      message: "Creator account created successfully.",
      data: { user, profile: result.profile },
    });
  } catch (error) {
    const dbError = error.cause ?? error;

    // Handle duplicate values caused by simultaneous requests
    if (dbError.code === "23505") {
      if (dbError.constraint === "users_email_unique") {
        return res.status(409).json({
          message: "An account with this email already exists.",
        });
      }

      if (dbError.constraint === "creator_username_unique") {
        return res.status(409).json({
          message: "This username is already taken.",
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
    const [user] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (!user || Buffer.byteLength(password, "utf8") > 72 || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }
    if (user.status !== "active") {
      return res.status(403).json({ message: "This account is suspended." });
    }
    if (user.role === "admin") {
      return res.status(403).json({ message: "Use the owner sign-in page at /admin." });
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
    setSessionCookie(res, account);

    return res.status(200).json({
      message: "Login successful.",
      data: {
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
    const [result] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        username: creatorProfiles.username,
        profilePhoto: creatorProfiles.profilePhoto,
        bio: creatorProfiles.bio,
        about: creatorProfiles.about,
      })
      .from(users)
      .leftJoin(creatorProfiles, eq(users.id, creatorProfiles.userId))
      .where(eq(users.id, req.user.userId))
      .limit(1);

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

const logout = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({
    message: "Logged out successfully.",
    data: null,
  });
};

module.exports = {
  register,
  login,
  getMe,
  logout,
};
