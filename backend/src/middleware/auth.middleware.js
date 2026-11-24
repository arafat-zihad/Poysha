const jwt = require("jsonwebtoken");
const { eq } = require("drizzle-orm");
const { db } = require("../config/db");
const { users } = require("../db/schema");

const protect = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "Authentication required. Please log in." });
  }

  let userId;
  let sessionVersion;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    userId = decoded?.userId;
    // Cookies issued before session revocation was added belong to version zero.
    sessionVersion = decoded?.sessionVersion ?? 0;
    if (!Number.isSafeInteger(userId) || userId <= 0 ||
        !Number.isSafeInteger(sessionVersion) || sessionVersion < 0) {
      throw new Error("Invalid session account");
    }
  } catch {
    return res.status(401).json({
      message: "Invalid or expired session. Please log in again.",
    });
  }

  try {
    const [account] = await db.select({
      userId: users.id, role: users.role, status: users.status, sessionVersion: users.sessionVersion,
    })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!account || account.role !== "creator") {
      return res.status(401).json({ message: "Account session is no longer valid. Please log in again." });
    }
    if (account.status !== "active") {
      return res.status(403).json({ message: "This account is suspended." });
    }
    if (account.sessionVersion !== sessionVersion) {
      return res.status(401).json({ message: "Your session has ended. Please log in again." });
    }
    req.user = account;
  } catch (error) {
    console.error("Session lookup failed:", error.cause?.code ?? error.code ?? error.name);
    return res.status(503).json({ message: "Could not verify your session. Please try again shortly." });
  }
  next();
};

module.exports = { protect };
