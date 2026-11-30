const { and, eq, isNull } = require("drizzle-orm");
const { db } = require("../config/db");
const { revokedCreatorSessions, users } = require("../db/schema");

const { readSession } = require("../services/creator-session");

const protect = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "Authentication required. Please log in." });
  }

  let session;
  try {
    session = readSession(token);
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
      .leftJoin(revokedCreatorSessions, eq(revokedCreatorSessions.tokenHash, session.tokenHash))
      .where(and(eq(users.id, session.userId), isNull(revokedCreatorSessions.tokenHash)))
      .limit(1);
    if (!account || account.role !== "creator") {
      return res.status(401).json({ message: "Account session is no longer valid. Please log in again." });
    }
    if (account.status !== "active") {
      return res.status(403).json({ message: "This account is suspended." });
    }
    if (account.sessionVersion !== session.sessionVersion) {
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
