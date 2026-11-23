const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { eq, sql } = require("drizzle-orm");

const { db } = require("../config/db");
const { reservedUsernames } = require("../config/reserved-usernames");
const { users, creatorProfiles } = require("../db/schema");

const setSessionCookie = (res, user) => {
  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role ?? "creator",
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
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
      const [newUser] = await tx
        .insert(users)
        .values({
          fullName: normalizedName,
          email: normalizedEmail,
          passwordHash,
        })
        .returning({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          role: users.role,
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
        });

      return { user: newUser, profile: newProfile };
    });

    setSessionCookie(res, result.user);

    // 6. Send successful response
    return res.status(201).json({
      message: "Creator account created successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Registration error:", error);

    // Handle duplicate values caused by simultaneous requests
    if (error.code === "23505") {
      if (error.constraint === "users_email_unique") {
        return res.status(409).json({
          message: "An account with this email already exists.",
        });
      }

      if (error.constraint === "creator_username_unique") {
        return res.status(409).json({
          message: "This username is already taken.",
        });
      }
    }

    if (error.code === "28P01") {
      return res.status(503).json({
        message:
          "Database authentication failed. Check DB_USER and DB_PASSWORD in backend/.env.",
      });
    }

    if (error.code === "3D000") {
      return res.status(503).json({
        message:
          "The configured PostgreSQL database does not exist. Check DB_NAME in backend/.env.",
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

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    setSessionCookie(res, user);

    return res.status(200).json({
      message: "Login successful.",
      data: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    if (error.code === "28P01") {
      return res.status(503).json({
        message:
          "Database authentication failed. Check DB_USER and DB_PASSWORD in backend/.env.",
      });
    }

    if (error.code === "3D000") {
      return res.status(503).json({
        message:
          "The configured PostgreSQL database does not exist. Check DB_NAME in backend/.env.",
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
      data: result,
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
