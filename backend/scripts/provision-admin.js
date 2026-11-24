const { createInterface } = require("node:readline/promises");
const { Writable } = require("node:stream");
const { randomBytes } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { eq, sql } = require("drizzle-orm");
const { db, pool } = require("../src/config/db");
const { users, adminCredentials, adminAuditLogs } = require("../src/db/schema");
const { mfaKey, encryptTotp, encodeTotpSecret } = require("../src/services/admin-auth");

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (process.argv.length !== 3 || !email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run admin:provision -- owner@example.com");
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("Run this command in a private interactive terminal.");
  mfaKey();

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
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error("The password must be at least 12 characters and at most 72 UTF-8 bytes.");
  }

  const secret = randomBytes(20);
  const passwordHash = await bcrypt.hash(password, 12);
  await db.transaction(async (tx) => {
    // Prevent concurrent provisioning from creating multiple owners.
    await tx.execute(sql`LOCK TABLE ${adminCredentials} IN SHARE ROW EXCLUSIVE MODE`);
    const [existing] = await tx.select({ userId: adminCredentials.userId }).from(adminCredentials).limit(1);
    if (existing) throw new Error("An owner is already enrolled.");
    const [account] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (account) throw new Error("Choose an email that is not already registered.");
    const [owner] = await tx.insert(users).values({
      email, passwordHash, fullName: "Poysha Owner", role: "admin",
    }).returning({ id: users.id });
    await tx.insert(adminCredentials).values({
      userId: owner.id, encryptedTotpSecret: encryptTotp(secret, owner.id),
    });
    await tx.insert(adminAuditLogs).values({ actorUserId: owner.id, action: "owner.provisioned" });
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
