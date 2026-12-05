const bcrypt = require("bcryptjs");
const { randomBytes } = require("node:crypto");
const { and, eq, gt, sql } = require("drizzle-orm");
const { db } = require("../config/db");
const { adminAuditLogs, adminCredentials, ownerSetupInvites, users } = require("../db/schema");
const { decryptTotp, encryptTotp, sessionHash, sessionLifetime, verifyTotp } = require("./admin-auth");

const inviteId = 1;
const inviteLifetimeHours = 24;
const passwordRequirement = "Use at least 12 characters and at most 72 UTF-8 bytes.";

function validOwnerPassword(password) {
  return typeof password === "string" && password.length >= 12 && Buffer.byteLength(password) <= 72;
}

async function lockOwnerEnrollment(tx) {
  await tx.execute(sql`LOCK TABLE ${adminCredentials} IN SHARE ROW EXCLUSIVE MODE`);
  const [existing] = await tx.select({ userId: adminCredentials.userId }).from(adminCredentials).limit(1);
  return !existing;
}

async function createOwner(tx, { email, passwordHash, secret, step, token }) {
  const [owner] = await tx.insert(users).values({
    email, passwordHash, fullName: "Poysha Owner", role: "admin",
  }).onConflictDoNothing().returning({ id: users.id, fullName: users.fullName });
  if (!owner) return null;

  await tx.insert(adminCredentials).values({
    userId: owner.id,
    encryptedTotpSecret: encryptTotp(secret, owner.id),
    lastTotpStep: step,
    sessionHash: token ? sessionHash(token) : null,
    sessionExpiresAt: token ? new Date(Date.now() + sessionLifetime) : null,
  });
  await tx.delete(ownerSetupInvites).where(eq(ownerSetupInvites.id, inviteId));
  await tx.insert(adminAuditLogs).values({ actorUserId: owner.id, action: "owner.provisioned" });
  if (token) await tx.insert(adminAuditLogs).values({ actorUserId: owner.id, action: "owner.signed_in" });
  return owner;
}

async function issueOwnerSetup(email) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = sessionHash(token);
  const values = {
    email, tokenHash,
    encryptedTotpSecret: encryptTotp(randomBytes(20), tokenHash),
    expiresAt: sql`clock_timestamp() + make_interval(hours => ${inviteLifetimeHours})`,
  };
  await db.transaction(async (tx) => {
    if (!await lockOwnerEnrollment(tx)) throw new Error("An owner is already enrolled.");
    const [account] = await tx.select({ id: users.id }).from(users)
      .where(sql`lower(${users.email}) = ${email}`).limit(1);
    if (account) throw new Error("Choose an email that is not already registered.");
    await tx.insert(ownerSetupInvites).values({ id: inviteId, ...values })
      .onConflictDoUpdate({ target: ownerSetupInvites.id, set: values });
  });
  return token;
}

async function readOwnerSetup(token, connection = db) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const tokenHash = sessionHash(token);
  const [invite] = await connection.select().from(ownerSetupInvites).where(and(
    eq(ownerSetupInvites.id, inviteId),
    eq(ownerSetupInvites.tokenHash, tokenHash),
    gt(ownerSetupInvites.expiresAt, sql`clock_timestamp()`),
  ));
  if (!invite) return null;
  return { email: invite.email, secret: decryptTotp(invite.encryptedTotpSecret, tokenHash) };
}

async function completeOwnerSetup({ inviteToken, password, code }) {
  const pending = await readOwnerSetup(inviteToken);
  if (!pending) return { status: "unavailable" };
  if (verifyTotp(pending.secret, code) === null) return { status: "invalid_code" };
  const passwordHash = await bcrypt.hash(password, 12);
  return db.transaction(async (tx) => {
    if (!await lockOwnerEnrollment(tx)) return { status: "unavailable" };
    const invite = await readOwnerSetup(inviteToken, tx);
    if (!invite) return { status: "unavailable" };
    const step = verifyTotp(invite.secret, code);
    if (step === null) return { status: "invalid_code" };

    const token = randomBytes(32).toString("base64url");
    const owner = await createOwner(tx, { ...invite, passwordHash, step, token });
    if (!owner) return { status: "email_in_use" };
    return { status: "success", token, owner };
  });
}

module.exports = {
  completeOwnerSetup, createOwner, inviteLifetimeHours, issueOwnerSetup, lockOwnerEnrollment,
  passwordRequirement, readOwnerSetup, validOwnerPassword,
};
