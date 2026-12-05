const express = require("express");
const bcrypt = require("bcryptjs");
const { randomBytes } = require("node:crypto");
const { and, desc, eq, gt, inArray, lt, sql } = require("drizzle-orm");
const QRCode = require("qrcode");
const { db } = require("../config/db");
const { isFrontendRequest } = require("../middleware/frontend-origin");
const {
  accountActivity, adminAuditLogs, adminCredentials, creatorProfiles, platformControls, users,
} = require("../db/schema");
const { readControls } = require("../services/platform-controls");
const {
  adminCookieOptions, cookieName, decryptTotp, encodeTotpSecret, sessionHash, sessionLifetime, verifyTotp,
} = require("../services/admin-auth");
const { completeOwnerSetup, passwordRequirement, readOwnerSetup, validOwnerPassword } = require("../services/owner-setup");
const { readCreatorAnalytics, readSiteAnalytics } = require("../services/chokh-analytics");
const { readFinancialRecords, showFinancialPage, showPaymentFindings } = require("../services/admin-finance");
const { mockCheckoutEnabled } = require("../config/mock-payments");
const { readCreatorTimeline } = require("../services/creator-timeline");
const { parseProfileUpdate, profileRevision, readEditableCreator, writeCreatorProfile, ownerProfileActions } = require("../services/creator-profile");
const { readSystemHealth, readRecoveryHistory } = require("../services/system-health");
const { readOwnerWithdrawals, approveWithdrawal } = require("../services/withdrawals");

const { limitAuthAttempts } = require("../services/auth-attempts");

const router = express.Router();
const pageSize = 25;
// An unrelated bcrypt hash keeps comparisons similar for unknown accounts.
const dummyHash = bcrypt.hashSync(randomBytes(32).toString("hex"), 12);

router.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (req.method === "POST" || req.method === "PATCH") {
    if (!isFrontendRequest(req)) {
      return res.status(403).json({ message: "This request did not come from Poysha." });
    }
  }
  next();
});

router.post("/session", limitAuthAttempts("owner-login", 10, 300), async (req, res) => {
  const { email, password, code } = req.body ?? {};
  if (typeof email !== "string" || !email.trim() || email.length > 255) {
    return res.status(400).json({ field: "email", message: "Enter your owner email address." });
  }
  if (typeof password !== "string" || !password || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ field: "password", message: "Enter your password using at most 72 UTF-8 bytes." });
  }
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ field: "code", message: "Enter the 6-digit code from your authenticator app." });
  }

  const [owner] = await db.select({
    id: users.id,
    fullName: users.fullName,
    passwordHash: users.passwordHash,
    secret: adminCredentials.encryptedTotpSecret,
  }).from(users)
    .innerJoin(adminCredentials, eq(adminCredentials.userId, users.id))
    .where(and(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`, eq(users.role, "admin"), eq(users.status, "active")))
    .limit(1);

  const passwordMatches = await bcrypt.compare(password, owner?.passwordHash ?? dummyHash);
  const invalid = () => res.status(401).json({ message: "Invalid owner credentials or verification code." });
  if (!owner || !passwordMatches) return invalid();
  const step = verifyTotp(decryptTotp(owner.secret, owner.id), code);
  if (step === null) return invalid();

  const token = randomBytes(32).toString("base64url");
  const accepted = await db.transaction(async (tx) => {
    const [activeOwner] = await tx.select({ id: users.id }).from(users)
      .where(and(eq(users.id, owner.id), eq(users.role, "admin"), eq(users.status, "active"))).for("update");
    if (!activeOwner) return false;
    const [updated] = await tx.update(adminCredentials)
      .set({
        lastTotpStep: step,
        sessionHash: sessionHash(token),
        sessionExpiresAt: new Date(Date.now() + sessionLifetime),
      })
      .where(and(eq(adminCredentials.userId, owner.id), lt(adminCredentials.lastTotpStep, step)))
      .returning({ userId: adminCredentials.userId });
    if (!updated) return false;
    await tx.insert(adminAuditLogs).values({ actorUserId: owner.id, action: "owner.signed_in" });
    return true;
  });
  if (!accepted) return invalid();

  res.cookie(cookieName, token, { ...adminCookieOptions(), maxAge: sessionLifetime });
  return res.json({ data: { id: owner.id, fullName: owner.fullName } });
});

const setupUnavailable = "This setup link has expired, has already been used, or was replaced. Ask the person who invited you for a new link.";

router.post("/setup", limitAuthAttempts("owner-setup-read", 20, 300), async (req, res) => {
  const invite = await readOwnerSetup(req.body?.inviteToken);
  if (!invite) return res.status(404).json({ message: setupUnavailable });

  const setupKey = encodeTotpSecret(invite.secret);
  const label = encodeURIComponent(`Poysha:${invite.email}`);
  const uri = `otpauth://totp/${label}?secret=${setupKey}&issuer=Poysha`;
  const qrCode = await QRCode.toDataURL(uri, { width: 224 });
  return res.json({ data: { email: invite.email, setupKey, qrCode } });
});

router.post("/setup/complete", limitAuthAttempts("owner-setup-complete", 10, 300), async (req, res) => {
  const { inviteToken, password, code } = req.body ?? {};
  if (!validOwnerPassword(password)) {
    return res.status(400).json({ field: "password", message: passwordRequirement });
  }
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ field: "code", message: "Enter the 6-digit code from your authenticator app." });
  }

  const result = await completeOwnerSetup({ inviteToken, password, code });
  if (result.status === "unavailable") return res.status(404).json({ message: setupUnavailable });
  if (result.status === "email_in_use") {
    return res.status(409).json({ message: "This email is already registered. Ask the person who invited you for a new link." });
  }
  if (result.status === "invalid_code") {
    return res.status(400).json({ field: "code", message: "That code didn’t match. Enter the current code from your authenticator app." });
  }
  res.cookie(cookieName, result.token, { ...adminCookieOptions(), maxAge: sessionLifetime });
  return res.status(201).json({ data: result.owner });
});

router.use(async (req, res, next) => {
  const token = req.cookies?.[cookieName];
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return res.status(401).json({ message: "Sign in to the owner console." });
  }
  const hash = sessionHash(token);
  const [owner] = await db.select({ id: users.id, fullName: users.fullName })
    .from(adminCredentials)
    .innerJoin(users, eq(adminCredentials.userId, users.id))
    .where(and(
      eq(adminCredentials.sessionHash, hash),
      gt(adminCredentials.sessionExpiresAt, sql`clock_timestamp()`),
      eq(users.role, "admin"),
      eq(users.status, "active"),
    ))
    .limit(1);
  if (!owner) return res.status(401).json({ message: "Your owner session has ended. Sign in again." });
  req.owner = owner;
  req.ownerSessionHash = hash;
  next();
});

router.get("/session", (req, res) => res.json({ data: req.owner }));
router.get("/system/health", async (_req, res) => res.json({ data: await readSystemHealth() }));
router.get("/system/recovery", async (_req, res) => res.json({ data: await readRecoveryHistory() }));
router.post("/logout", async (req, res) => {
  await db.transaction(async (tx) => {
    const [session] = await tx.update(adminCredentials)
      .set({ sessionHash: null, sessionExpiresAt: null })
      .where(and(eq(adminCredentials.userId, req.owner.id), eq(adminCredentials.sessionHash, req.ownerSessionHash)))
      .returning({ userId: adminCredentials.userId });
    if (session) await tx.insert(adminAuditLogs).values({ actorUserId: req.owner.id, action: "owner.signed_out" });
  });
  res.clearCookie(cookieName, adminCookieOptions());
  return res.json({ data: null });
});

router.get("/overview", async (req, res) => {
  const days = trafficDays(req.query.days);
  if (!days) return res.status(400).json({ message: "Choose 7, 30, or 90 days." });

  // Match Chokh's reporting window, which includes today in Bangladesh time.
  const { rows: [data] } = await db.execute(sql`
    WITH bounds AS (
      SELECT ((date_trunc('day', statement_timestamp() AT TIME ZONE 'Asia/Dhaka')
                - (${days - 1}::int * interval '1 day')) AT TIME ZONE 'Asia/Dhaka') AS start_at,
             statement_timestamp() AS end_at
    ), completed AS (
      SELECT amount
      FROM support_payments, bounds
      WHERE status = 'confirmed' AND confirmed_at >= start_at AND confirmed_at <= end_at
      ${mockCheckoutEnabled ? sql`
        UNION ALL
        SELECT amount
        FROM mock_payments, bounds
        WHERE status = 'completed' AND resolved_at >= start_at AND resolved_at <= end_at
      ` : sql.empty()}
    )
    SELECT
      (SELECT count(*)::int FROM users WHERE role = 'creator') AS "creators",
      (SELECT count(*)::int FROM users WHERE role = 'creator' AND status = 'suspended') AS "suspended",
      COALESCE(SUM(amount), 0)::text AS "creatorEarnings",
      COALESCE((SELECT SUM(fee_amount) FROM withdrawals, bounds
        WHERE status = 'paid' AND reviewed_at >= start_at AND reviewed_at <= end_at), 0)::text AS "poyshaEarnings",
      COALESCE((SELECT SUM(credit.payment_fee_amount)
        FROM creator_earnings AS credit JOIN support_payments AS payment ON payment.id = credit.payment_id
        CROSS JOIN bounds
        WHERE payment.status = 'confirmed'
          AND payment.confirmed_at >= start_at AND payment.confirmed_at <= end_at), 0)::text AS "legacySupportFees"
    FROM completed
  `);
  return res.json({ data });
});

function trafficDays(value) {
  return value === undefined ? 7 : ["7", "30", "90"].includes(value) ? Number(value) : null;
}

router.get("/traffic", async (req, res) => {
  const days = trafficDays(req.query.days);
  if (!days) return res.status(400).json({ message: "Choose 7, 30, or 90 days." });
  const data = await readSiteAnalytics(days);
  if (!data) return res.status(503).json({ message: "Chokh traffic is currently unavailable." });
  return res.json({ data });
});

const creatorFields = {
  id: users.id, fullName: users.fullName, email: users.email, status: users.status,
  createdAt: users.createdAt,
  profileId: creatorProfiles.id, username: creatorProfiles.username,
};

router.get("/creators", async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase().slice(0, 100) : "";
  const before = Number(req.query.before);
  const status = req.query.status;
  const rows = await db.select({ ...creatorFields, profilePhoto: creatorProfiles.profilePhoto }).from(users)
    .innerJoin(creatorProfiles, eq(creatorProfiles.userId, users.id))
    .where(and(
      eq(users.role, "creator"),
      Number.isSafeInteger(before) && before > 0 ? lt(users.id, before) : undefined,
      status === "active" || status === "suspended" ? eq(users.status, status) : undefined,
      query ? sql`(strpos(lower(${users.fullName}), ${query}) > 0
        OR strpos(lower(${users.email}), ${query}) > 0
        OR strpos(lower(${creatorProfiles.username}), ${query}) > 0)` : undefined,
    ))
    .orderBy(desc(users.id)).limit(pageSize + 1);
  return res.json({ data: { rows: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].id : null } });
});

router.param("id", (req, res, next, value) => {
  const id = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id <= 0) {
    return res.status(404).json({ message: "Creator not found." });
  }
  req.creatorUserId = id;
  next();
});

async function findCreator(id, { includePhoto = false } = {}) {
  const [creator] = await db.select({
    ...creatorFields, usernameAssignedAt: creatorProfiles.usernameAssignedAt, bio: creatorProfiles.bio, about: creatorProfiles.about,
    ...(includePhoto && { profilePhoto: creatorProfiles.profilePhoto }),
  }).from(users)
    .innerJoin(creatorProfiles, eq(creatorProfiles.userId, users.id))
    .where(and(eq(users.id, id), eq(users.role, "creator"))).limit(1);
  return creator;
}

const moderationActions = ["creator.suspended", "creator.restored"];
const creatorActions = ["account.created", "account.signed_in", "profile.updated", "profile.username_changed"];

function page(rows, cursor = (row) => row.id) {
  return { rows: rows.slice(0, pageSize), next: rows.length > pageSize ? cursor(rows[pageSize - 1]) : null };
}

function readAudit({ target, before, actions, limit = pageSize + 1 } = {}) {
  return db.select({
    id: adminAuditLogs.id, actor: users.fullName, targetUserId: adminAuditLogs.targetUserId,
    action: adminAuditLogs.action, reason: adminAuditLogs.reason, createdAt: adminAuditLogs.createdAt,
  }).from(adminAuditLogs).leftJoin(users, eq(adminAuditLogs.actorUserId, users.id))
    .where(and(target ? eq(adminAuditLogs.targetUserId, target) : undefined,
      Number.isSafeInteger(before) && before > 0 ? lt(adminAuditLogs.id, before) : undefined,
      actions?.length ? inArray(adminAuditLogs.action, actions) : undefined))
    .orderBy(desc(adminAuditLogs.id)).limit(limit);
}

function readActivity(userId, before, action) {
  return db.select({ id: accountActivity.id, action: accountActivity.action, createdAt: accountActivity.createdAt })
    .from(accountActivity).where(and(eq(accountActivity.userId, userId),
      Number.isSafeInteger(before) && before > 0 ? lt(accountActivity.id, before) : undefined,
      creatorActions.includes(action) ? eq(accountActivity.action, action) : undefined))
    .orderBy(desc(accountActivity.id)).limit(pageSize + 1);
}

router.get("/creators/:id", async (req, res) => {
  const creator = await findCreator(req.creatorUserId, { includePhoto: true });
  if (!creator) return res.status(404).json({ message: "Creator not found." });
  if (req.query.summary === "1") {
    const [moderation] = await readAudit({ target: creator.id, actions: moderationActions, limit: 1 });
    return res.json({ data: { creator, moderation: moderation ?? null } });
  }
  const [finance, activity, audit] = await Promise.all([
    readFinancialRecords(creator.profileId), readActivity(creator.id), readAudit({ target: creator.id }),
  ]);
  return res.json({ data: { creator, finance, activity: activity.slice(0, pageSize), audit: audit.slice(0, pageSize) } });
});

router.get("/creators/:id/profile", async (req, res) => {
  const account = await readEditableCreator(db, req.creatorUserId);
  if (!account) return res.status(404).json({ message: "Creator not found." });
  const { fullName, username, bio, about, profilePhoto, email } = account;
  return res.json({ data: { fullName, username, bio, about, profilePhoto, email, revision: profileRevision(account) } });
});

router.patch("/creators/:id/profile", async (req, res) => {
  const { reason, revision, ...fields } = req.body ?? {};
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 400 ||
      typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision) ||
      Object.keys(fields).some((key) => !["fullName", "username", "bio", "about", "profilePhoto", "email"].includes(key))) {
    return res.status(400).json({ message: "Provide valid profile fields and a reason of up to 400 characters." });
  }
  const parsed = parseProfileUpdate(fields, { allowEmail: true });
  if (parsed.error) return res.status(parsed.status ?? 400).json({ message: parsed.error });

  try {
    const data = await db.transaction(async (tx) => {
      const current = await readEditableCreator(tx, req.creatorUserId, { lock: true });
      if (!current) return null;
      if (profileRevision(current) !== revision) return "conflict";
      const { row, changed, renamed, emailChanged } = await writeCreatorProfile(tx, req.creatorUserId, current, parsed.values);
      const [profileAction, usernameAction, emailAction] = ownerProfileActions;
      const actions = [];
      if (changed.some((key) => key !== "email" && (key !== "username" || !renamed))) actions.push(profileAction);
      if (renamed) actions.push(usernameAction);
      if (emailChanged) actions.push(emailAction);
      if (actions.length) {
        await tx.insert(adminAuditLogs).values(actions.map((action) => ({
          actorUserId: req.owner.id, targetUserId: req.creatorUserId, action,
          reason: reason.trim(), createdAt: sql`clock_timestamp()`,
        })));
      }
      return { ...row, revision: profileRevision(row) };
    });
    if (!data) return res.status(404).json({ message: "Creator not found." });
    if (data === "conflict") return res.status(412).json({
      message: "This profile changed while you were editing. Reload it before saving.",
    });
    return res.json({ data });
  } catch (error) {
    const constraint = (error.cause ?? error).constraint;
    if (constraint === "creator_username_unique") {
      return res.status(409).json({ message: "This username is already taken." });
    }
    if (constraint === "users_email_unique") {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    throw error;
  }
});

router.get("/creators/:id/finance/:kind", async (req, res) => {
  const creator = await findCreator(req.creatorUserId);
  if (!creator) return res.status(404).json({ message: "Creator not found." });
  return showFinancialPage(req, res, creator.profileId);
});

router.get("/creators/:id/finance/payments/:paymentId", async (req, res) => {
  const creator = await findCreator(req.creatorUserId);
  if (!creator) return res.status(404).json({ message: "Creator not found." });
  return showPaymentFindings(req, res, creator.profileId);
});

router.get("/creators/:id/activity", async (req, res) => {
  const creator = await findCreator(req.creatorUserId);
  if (!creator) return res.status(404).json({ message: "Creator not found." });
  const before = Number(req.query.before);
  const { action, source } = req.query;
  const rows = source === "moderation"
    ? await readAudit({ target: creator.id, before, actions: moderationActions.includes(action) ? [action] : moderationActions })
    : await readActivity(creator.id, before, action);
  return res.json({ data: page(rows) });
});

router.get("/creators/:id/traffic", async (req, res) => {
  const creator = await findCreator(req.creatorUserId);
  if (!creator) return res.status(404).json({ message: "Creator not found." });
  const days = trafficDays(req.query.days);
  if (!days) return res.status(400).json({ message: "Choose 7, 30, or 90 days." });
  const data = await readCreatorAnalytics({
    id: creator.profileId, username: creator.username, usernameAssignedAt: creator.usernameAssignedAt,
  }, days);
  if (!data) return res.status(503).json({ message: "Chokh traffic is currently unavailable." });
  return res.json({ data });
});

router.get("/creators/:id/timeline", async (req, res) => {
  const creator = await findCreator(req.creatorUserId);
  if (!creator) return res.status(404).json({ message: "Creator not found." });
  const data = await readCreatorTimeline(creator, req.query);
  if (!data) return res.status(400).json({ message: "Choose a valid activity filter or start from the first page." });
  return res.json({ data });
});

function lockCreator(tx, id) {
  return tx.select({ status: users.status }).from(users)
    .innerJoin(creatorProfiles, eq(creatorProfiles.userId, users.id))
    .where(and(eq(users.id, id), eq(users.role, "creator")))
    .for("update", { of: users });
}

router.post("/creators/:id/sessions/revoke", async (req, res) => {
  const { reason } = req.body ?? {};
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 400) {
    return res.status(400).json({ message: "Provide a reason of up to 400 characters." });
  }
  const revoked = await db.transaction(async (tx) => {
    const [creator] = await lockCreator(tx, req.creatorUserId);
    if (!creator) return false;
    await tx.update(users).set({ sessionVersion: sql`${users.sessionVersion} + 1` })
      .where(eq(users.id, req.creatorUserId));
    await tx.insert(adminAuditLogs).values({
      actorUserId: req.owner.id, targetUserId: req.creatorUserId,
      action: "creator.sessions_revoked", reason: reason.trim(), createdAt: sql`clock_timestamp()`,
    });
    return true;
  });
  if (!revoked) return res.status(404).json({ message: "Creator not found." });
  return res.json({ data: { revoked } });
});

router.patch("/creators/:id/status", async (req, res) => {
  const { status, reason } = req.body ?? {};
  if (!["active", "suspended"].includes(status) || typeof reason !== "string" ||
      !reason.trim() || reason.trim().length > 400) {
    return res.status(400).json({ message: "Choose a status and provide a reason of up to 400 characters." });
  }

  const updated = await db.transaction(async (tx) => {
    const [creator] = await lockCreator(tx, req.creatorUserId);
    if (!creator) return false;
    if (creator.status === status) return true;
    await tx.update(users).set({
      status,
      updatedAt: new Date(),
      sessionVersion: status === "suspended" ? sql`${users.sessionVersion} + 1` : undefined,
    }).where(eq(users.id, req.creatorUserId));
    await tx.insert(adminAuditLogs).values({
      actorUserId: req.owner.id, targetUserId: req.creatorUserId,
      action: status === "suspended" ? "creator.suspended" : "creator.restored",
      reason: reason.trim(),
      createdAt: sql`clock_timestamp()`,
    });
    return true;
  });
  if (!updated) return res.status(404).json({ message: "Creator not found." });
  return res.json({ data: { status } });
});

const checkoutActions = {
  open: "platform.checkout_opened",
  finish_pending: "platform.checkout_finish_pending",
  paused: "platform.checkout_paused",
};

router.get("/platform", async (req, res) => res.json({ data: await readControls() }));
router.patch("/platform", async (req, res) => {
  const { registrationsOpen, checkoutPolicy, maintenance, version, reason } = req.body ?? {};
  if (typeof registrationsOpen !== "boolean" || typeof maintenance !== "boolean" ||
      (typeof checkoutPolicy !== "string" || !Object.hasOwn(checkoutActions, checkoutPolicy)) || !Number.isSafeInteger(version) || version < 1 ||
      typeof reason !== "string" || !reason.trim() || reason.trim().length > 400) {
    return res.status(400).json({ message: "Provide valid platform settings and a reason." });
  }
  const data = await db.transaction(async (tx) => {
    const current = await readControls(tx, "update");
    if (current.version !== version) return null;
    const actions = [];
    if (current.registrationsOpen !== registrationsOpen) {
      actions.push(registrationsOpen ? "platform.registrations_opened" : "platform.registrations_paused");
    }
    if (current.checkoutPolicy !== checkoutPolicy) actions.push(checkoutActions[checkoutPolicy]);
    if (current.maintenance !== maintenance) {
      actions.push(maintenance ? "platform.maintenance_enabled" : "platform.maintenance_disabled");
    }
    if (!actions.length) return current;
    const settings = { registrationsOpen, checkoutPolicy, maintenance, version: version + 1 };
    await tx.update(platformControls).set(settings).where(eq(platformControls.id, 1));
    await tx.insert(adminAuditLogs).values(actions.map((action) => ({
      actorUserId: req.owner.id, action, reason: reason.trim(),
    })));
    return settings;
  });
  if (!data) return res.status(409).json({ message: "Platform settings changed. Reload and review them before saving." });
  return res.json({ data });
});

router.get("/finance", async (req, res) => res.json({ data: await readFinancialRecords() }));
router.get("/withdrawals", async (req, res) => {
  const status = req.query.status ?? "pending";
  const before = Number(req.query.before);
  if (!["pending", "paid"].includes(status)) {
    return res.status(400).json({ message: "Choose pending or paid withdrawals." });
  }
  const data = await readOwnerWithdrawals(status, Number.isSafeInteger(before) && before > 0 ? before : undefined);
  return res.json({ data });
});
router.post("/withdrawals/:withdrawalId/approve", async (req, res) => {
  const id = Number(req.params.withdrawalId);
  const reference = req.body?.reference ?? "";
  if (!/^\d+$/.test(req.params.withdrawalId) || !Number.isSafeInteger(id) || id < 1 ||
      typeof reference !== "string" || reference.trim().length > 100) {
    return res.status(400).json({ message: "Enter a valid withdrawal and payout reference." });
  }
  const result = await approveWithdrawal(id, req.owner.id, reference.trim());
  if (result === "missing") return res.status(404).json({ message: "Withdrawal not found." });
  if (result === "reference") return res.status(400).json({ message: "Enter the transfer reference after sending the payout." });
  return res.json({ data: { id, status: result } });
});
router.get("/finance/:kind", (req, res) => showFinancialPage(req, res));
router.get("/finance/payments/:paymentId", (req, res) => showPaymentFindings(req, res));
router.get("/audit", async (req, res) => {
  const rows = await readAudit({ before: Number(req.query.before) });
  return res.json({ data: { rows: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].id : null } });
});

router.use((error, req, res, next) => {
  console.error("Owner console request failed:", error.cause?.code ?? error.code ?? error.name);
  if (res.headersSent) return next(error);
  return res.status(503).json({ message: "The owner console could not load this request." });
});

module.exports = router;
