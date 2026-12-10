const { createHash, randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");

const sessionLifetime = 7 * 24 * 60 * 60;
const mobileAudience = "poysha-creator-mobile";

function sessionCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };
}

function issueSession(res, user) {
  const mobile = res.locals.mobileCreator === true;
  const token = jwt.sign({ userId: user.id, sessionVersion: user.sessionVersion }, process.env.JWT_SECRET, {
    algorithm: "HS256", expiresIn: sessionLifetime, jwtid: randomUUID(),
    ...(mobile && { audience: mobileAudience }),
  });
  if (mobile) return { sessionToken: token };
  res.cookie("token", token, { ...sessionCookieOptions(), maxAge: sessionLifetime * 1000 });
}

function creatorSessionToken(req, res) {
  return res.locals.mobileCreator
    ? req.get("authorization")?.match(/^Bearer ([\w.-]+)$/i)?.[1]
    : req.cookies?.token;
}

function readSession(token, { mobile = false } = {}) {
  const { userId, sessionVersion = 0, exp, aud } = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ["HS256"],
    ...(mobile && { audience: mobileAudience }),
  });
  if (!Number.isSafeInteger(userId) || userId <= 0 || !Number.isSafeInteger(sessionVersion) ||
      sessionVersion < 0 || !Number.isSafeInteger(exp) || (!mobile && aud !== undefined)) {
    throw new Error("Invalid creator session");
  }
  return { userId, sessionVersion, expiresAt: new Date(exp * 1000), tokenHash: createHash("sha256").update(token).digest("hex") };
}

module.exports = { creatorSessionToken, issueSession, readSession, sessionCookieOptions };
