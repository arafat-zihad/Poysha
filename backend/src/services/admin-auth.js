const {
  createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual,
} = require("node:crypto");

const base32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const cookieName = "poysha_admin";
const sessionLifetime = 30 * 60 * 1000;

function mfaKey() {
  const value = process.env.ADMIN_TOTP_KEY ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw new Error("ADMIN_TOTP_KEY must contain 32 random bytes encoded as base64url.");
  }
  return Buffer.from(value, "base64url");
}

function encryptTotp(secret, userId) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", mfaKey(), iv);
  cipher.setAAD(Buffer.from(String(userId)));
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((value) => value.toString("base64url")).join(".");
}

function decryptTotp(value, userId) {
  const [iv, tag, ciphertext] = value.split(".").map((value) => Buffer.from(value, "base64url"));
  const cipher = createDecipheriv("aes-256-gcm", mfaKey(), iv);
  cipher.setAAD(Buffer.from(String(userId)));
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(ciphertext), cipher.final()]);
}

function encodeTotpSecret(secret) {
  let value = 0;
  let bits = 0;
  let result = "";
  for (const byte of secret) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += base32[(value >>> bits) & 31];
    }
  }
  return bits ? result + base32[(value << (5 - bits)) & 31] : result;
}

function verifyTotp(secret, code, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const step of [current, current - 1, current + 1]) {
    if (step < 0) continue;
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hash = createHmac("sha1", secret).update(counter).digest();
    const truncated = hash.readUInt32BE(hash.at(-1) & 15) & 0x7fffffff;
    const expected = String(truncated % 1_000_000).padStart(6, "0");
    if (timingSafeEqual(Buffer.from(code), Buffer.from(expected))) return step;
  }
  return null;
}

function sessionHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

function adminCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/admin" };
}

module.exports = {
  adminCookieOptions, cookieName, decryptTotp, encodeTotpSecret, encryptTotp,
  mfaKey, sessionHash, sessionLifetime, verifyTotp,
};
