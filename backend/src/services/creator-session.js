const { createHash, randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");

const sessionLifetime = 7 * 24 * 60 * 60;

function sessionCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };
}

function setSessionCookie(res, user) {
  const token = jwt.sign({ userId: user.id, sessionVersion: user.sessionVersion }, process.env.JWT_SECRET, {
    algorithm: "HS256", expiresIn: sessionLifetime, jwtid: randomUUID(),
  });
  res.cookie("token", token, { ...sessionCookieOptions(), maxAge: sessionLifetime * 1000 });
}

function readSession(token) {
  const { userId, sessionVersion = 0, exp } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  if (!Number.isSafeInteger(userId) || userId <= 0 || !Number.isSafeInteger(sessionVersion) ||
      sessionVersion < 0 || !Number.isSafeInteger(exp)) {
    throw new Error("Invalid creator session");
  }
  return { userId, sessionVersion, expiresAt: new Date(exp * 1000), tokenHash: createHash("sha256").update(token).digest("hex") };
}

module.exports = { readSession, sessionCookieOptions, setSessionCookie };
