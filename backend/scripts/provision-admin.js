const { createInterface } = require("node:readline/promises");
const { Writable } = require("node:stream");
const { randomBytes } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { db, pool } = require("../src/config/db");
const { mfaKey, encodeTotpSecret } = require("../src/services/admin-auth");
const {
  createOwner, inviteLifetimeHours, issueOwnerSetup, lockOwnerEnrollment, passwordRequirement, validOwnerPassword,
} = require("../src/services/owner-setup");

async function main() {
  const [address, option, ...extra] = process.argv.slice(2);
  const email = address?.trim().toLowerCase();
  if (extra.length || (option !== undefined && option !== "--invite") ||
      !email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run admin:provision -- owner@example.com [--invite]");
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("Run this command in a private interactive terminal.");
  mfaKey();

  if (option === "--invite") {
    const frontend = URL.parse(process.env.FRONTEND_URL ?? "");
    const localHttp = process.env.NODE_ENV !== "production" && frontend?.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(frontend.hostname);
    if (frontend?.protocol !== "https:" && !localHttp) {
      throw new Error("Set FRONTEND_URL to the HTTPS address for the owner console.");
    }
    const link = new URL("/admin/setup", frontend.origin);
    link.hash = await issueOwnerSetup(email);
    console.log(`Share this single-use setup link privately with ${email}. It expires in ${inviteLifetimeHours} hours.`);
    console.log(link.href);
    return;
  }

  process.stdout.write("Choose an owner password (12 characters minimum): ");
  const terminal = createInterface({
    input: process.stdin,
    output: new Writable({ write(_chunk, _encoding, callback) { callback(); } }),
    terminal: true,
  });
  let password;
  try {
    password = await terminal.question("");
  } finally {
    terminal.close();
    process.stdout.write("\n");
  }
  if (!validOwnerPassword(password)) throw new Error(passwordRequirement);

  const secret = randomBytes(20);
  const passwordHash = await bcrypt.hash(password, 12);
  await db.transaction(async (tx) => {
    if (!await lockOwnerEnrollment(tx)) throw new Error("An owner is already enrolled.");
    if (!await createOwner(tx, { email, passwordHash, secret })) {
      throw new Error("Choose an email that is not already registered.");
    }
  });
  console.log("Add this setup key to your authenticator app as a time-based account.");
  console.log(encodeTotpSecret(secret));
  console.log("Sign in at /admin with your email, password, and the generated six-digit code.");
}

main().catch((error) => {
  const code = error.cause?.code ?? error.code;
  console.error(code ? `Owner provisioning failed (${code}).` : error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
