const {
  pgTable,
  bigint,
  varchar,
  text,
  numeric,
  timestamp,
  check,
  uniqueIndex,
  index,
  uuid,
  boolean,
  integer,
} = require("drizzle-orm/pg-core");

const { sql } = require("drizzle-orm");
const { reservedUsernames } = require("../config/reserved-usernames");

// USERS TABLE
const users = pgTable(
  "users",
  {
    id: bigint("id", { mode: "number" })
      .generatedAlwaysAsIdentity()
      .primaryKey(),

    fullName: varchar("full_name", { length: 100 }).notNull(),

    email: varchar("email", { length: 255 }).notNull(),

    passwordHash: text("password_hash").notNull(),

    role: varchar("role", { length: 20 }).notNull().default("creator"),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    sessionVersion: integer("session_version").notNull().default(0),

    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("users_email_unique").on(sql`lower(${table.email})`),
    check("users_role_check", sql`${table.role} IN ('creator', 'admin')`),
    check("users_status_check", sql`${table.status} IN ('active', 'suspended')`),
  ],
);

// CREATOR PROFILES TABLE
const creatorProfiles = pgTable(
  "creator_profiles",
  {
    id: bigint("id", { mode: "number" })
      .generatedAlwaysAsIdentity()
      .primaryKey(),

    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),

    username: varchar("username", { length: 30 }).notNull(),

    usernameAssignedAt: timestamp("username_assigned_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),

    profilePhoto: text("profile_photo"),

    bio: varchar("bio", { length: 300 }),
    about: varchar("about", { length: 2000 }),
    featuredLink: varchar("featured_link", { length: 2048 }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("creator_username_unique").on(sql`lower(${table.username})`),
    check(
      "creator_username_format",
      sql`${table.username} ~ '^[a-zA-Z0-9_]+$'`,
    ),
    check(
      "creator_username_not_reserved",
      sql`lower(${table.username}) NOT IN (${sql.raw([...reservedUsernames].map((name) => `'${name}'`).join(", "))})`,
    ),
  ],
);

const supportPayments = pgTable("support_payments", {
  id: uuid("id").primaryKey(),
  creatorProfileId: bigint("creator_profile_id", { mode: "number" }).notNull()
    .references(() => creatorProfiles.id, { onDelete: "restrict" }),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  provider: varchar("provider", { length: 32 }).notNull(),
  providerReference: varchar("provider_reference", { length: 128 }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  reviewAfter: timestamp("review_after", { withTimezone: true, mode: "date" }).notNull(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: "date" }),
}, (table) => [
  uniqueIndex("support_payments_provider_reference_idx").on(table.provider, table.providerReference),
  index("support_payments_created_idx").on(table.createdAt, table.id),
  index("support_payments_creator_created_idx").on(table.creatorProfileId, table.createdAt, table.id),
  index("support_payments_creator_confirmed_idx").on(table.creatorProfileId, table.confirmedAt, table.id)
    .where(sql`${table.status} = 'confirmed'`),
  index("support_payments_pending_review_idx").on(table.reviewAfter).where(sql`${table.status} = 'pending'`),
  check("support_payments_amount_check", sql`${table.amount} > 0`),
  check("support_payments_currency_check", sql`${table.currency} = 'BDT'`),
  check("support_payments_state_check", sql`
    (${table.status} = 'pending' AND ${table.providerReference} IS NULL AND ${table.confirmedAt} IS NULL)
    OR (${table.status} = 'confirmed' AND ${table.providerReference} IS NOT NULL AND ${table.confirmedAt} IS NOT NULL)`),
]);

const paymentReconciliation = pgTable("payment_reconciliation", {
  id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
  paymentId: uuid("payment_id").notNull().references(() => supportPayments.id, { onDelete: "restrict" }),
  code: varchar("code", { length: 32 }).notNull(),
  observationKey: varchar("observation_key", { length: 64 }).notNull(),
  observedProvider: varchar("observed_provider", { length: 32 }).notNull(),
  observedReference: varchar("observed_reference", { length: 128 }).notNull(),
  observedAmount: numeric("observed_amount", { precision: 12, scale: 2 }).notNull(),
  observedCurrency: varchar("observed_currency", { length: 3 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("payment_reconciliation_observation_idx").on(table.paymentId, table.observationKey),
  index("payment_reconciliation_payment_id_idx").on(table.paymentId, table.id),
  check("payment_reconciliation_code_check", sql`${table.code} IN
    ('amount_mismatch', 'currency_mismatch', 'provider_mismatch', 'duplicate_reference', 'reference_conflict')`),
]);

const creatorEarnings = pgTable(
  "creator_earnings",
  {
    id: bigint("id", { mode: "number" })
      .generatedAlwaysAsIdentity()
      .primaryKey(),

    creatorProfileId: bigint("creator_profile_id", { mode: "number" })
      .notNull()
      .references(() => creatorProfiles.id, { onDelete: "restrict" }),

    paymentId: uuid("payment_id").references(() => supportPayments.id, { onDelete: "restrict" }),

    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paymentFeeAmount: numeric("payment_fee_amount", { precision: 12, scale: 2 }).notNull().default("0"),

    status: varchar("status", { length: 20 }).notNull().default("pending"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("creator_earnings_creator_profile_idx").on(table.creatorProfileId),
    uniqueIndex("creator_earnings_payment_idx").on(table.paymentId),
    check("creator_earnings_amount_check", sql`${table.amount} >= 0`),
    check("creator_earnings_payment_fee_check", sql`${table.paymentFeeAmount} >= 0`),
    check(
      "creator_earnings_status_check",
      sql`${table.status} IN ('pending', 'available', 'paid')`,
    ),
  ],
);

const withdrawals = pgTable("withdrawals", {
  id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
  requestKey: uuid("request_key").notNull().unique(),
  creatorProfileId: bigint("creator_profile_id", { mode: "number" }).notNull()
    .references(() => creatorProfiles.id, { onDelete: "restrict" }),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  feeAmount: numeric("fee_amount", { precision: 14, scale: 2 }),
  previouslyChargedAmount: numeric("previously_charged_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  simulated: boolean("simulated").notNull(),
  status: varchar("status", { length: 10 }).notNull().default("pending"),
  method: varchar("method", { length: 10 }).notNull(),
  account: varchar("account", { length: 32 }).notNull(),
  bank: varchar("bank", { length: 100 }),
  reference: varchar("reference", { length: 100 }),
  reviewedBy: bigint("reviewed_by", { mode: "number" }).references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
}, (table) => [
  index("withdrawals_creator_idx").on(table.creatorProfileId, table.simulated, table.id),
  index("withdrawals_status_idx").on(table.status, table.id),
  uniqueIndex("withdrawals_pending_idx").on(table.creatorProfileId, table.simulated)
    .where(sql`${table.status} = 'pending'`),
  check("withdrawals_amount_check", sql`${table.amount} > 0`),
  check("withdrawals_fee_check", sql`
    ${table.previouslyChargedAmount} BETWEEN 0 AND ${table.amount}
    AND (${table.feeAmount} IS NULL OR ${table.feeAmount} = ROUND((${table.amount} - ${table.previouslyChargedAmount}) * 0.025, 2))`),
  check("withdrawals_method_check", sql`${table.method} IN ('bkash', 'nagad', 'rocket', 'bank')`),
  check("withdrawals_state_check", sql`
    (${table.status} = 'pending' AND ${table.reviewedAt} IS NULL AND ${table.reviewedBy} IS NULL AND ${table.reference} IS NULL)
    OR (${table.status} = 'paid' AND ${table.reviewedAt} IS NOT NULL AND ${table.reviewedBy} IS NOT NULL
      AND (${table.simulated} OR ${table.reference} IS NOT NULL))`),
]);

const mockPayments = pgTable(
  "mock_payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    creatorProfileId: bigint("creator_profile_id", { mode: "number" })
      .notNull().references(() => creatorProfiles.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paymentFeeAmount: numeric("payment_fee_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    supporterName: varchar("supporter_name", { length: 80 }),
    message: varchar("message", { length: 300 }),
    shurjopayOrderId: varchar("shurjopay_order_id", { length: 128 }),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: "date" }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => [
    index("mock_payments_creator_status_idx").on(table.creatorProfileId, table.status),
    index("mock_payments_creator_created_idx").on(table.creatorProfileId, table.createdAt),
    index("mock_payments_creator_completed_idx")
      .on(table.creatorProfileId, sql`COALESCE(${table.resolvedAt}, ${table.createdAt})`, table.id)
      .where(sql`${table.status} = 'completed'`),
    check("mock_payments_amount_check", sql`${table.amount} > 0`),
    check("mock_payments_payment_fee_check", sql`${table.paymentFeeAmount} BETWEEN 0 AND ${table.amount}`),
    check("mock_payments_status_check", sql`${table.status} IN ('pending', 'completed', 'cancelled')`),
  ],
);

const adminCredentials = pgTable("admin_credentials", {
  userId: bigint("user_id", { mode: "number" }).primaryKey().references(() => users.id, { onDelete: "cascade" }),
  encryptedTotpSecret: text("encrypted_totp_secret").notNull(),
  lastTotpStep: bigint("last_totp_step", { mode: "number" }).notNull().default(-1),
  sessionHash: varchar("session_hash", { length: 64 }),
  sessionExpiresAt: timestamp("session_expires_at", { withTimezone: true, mode: "date" }),
}, (table) => [uniqueIndex("admin_credentials_session_hash_idx").on(table.sessionHash)]);

const ownerSetupInvites = pgTable("owner_setup_invites", {
  id: integer("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  encryptedTotpSecret: text("encrypted_totp_secret").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
}, (table) => [check("owner_setup_invites_singleton", sql`${table.id} = 1`)]);

const adminAuditLogs = pgTable("admin_audit_logs", {
  id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
  actorUserId: bigint("actor_user_id", { mode: "number" }).references(() => users.id, { onDelete: "set null" }),
  targetUserId: bigint("target_user_id", { mode: "number" }).references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 40 }).notNull(),
  reason: varchar("reason", { length: 400 }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
}, (table) => [
  index("admin_audit_target_idx").on(table.targetUserId, table.id),
  index("admin_audit_target_created_idx").on(table.targetUserId, table.createdAt),
]);

const accountActivity = pgTable("account_activity", {
  id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
  userId: bigint("user_id", { mode: "number" }).notNull().references(() => users.id, { onDelete: "cascade" }),
  action: varchar("action", { length: 40 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
}, (table) => [
  index("account_activity_user_idx").on(table.userId, table.id),
  index("account_activity_user_created_idx").on(table.userId, table.createdAt),
]);

const platformControls = pgTable("platform_controls", {
  id: integer("id").primaryKey(),
  registrationsOpen: boolean("registrations_open").notNull().default(true),
  checkoutPolicy: varchar("checkout_policy", { length: 20 }).notNull().default("open"),
  maintenance: boolean("maintenance").notNull().default(false),
  version: integer("version").notNull().default(1),
}, (table) => [
  check("platform_controls_singleton", sql`${table.id} = 1`),
  check("platform_checkout_policy", sql`${table.checkoutPolicy} IN ('open', 'finish_pending', 'paused')`),
]);

const revokedCreatorSessions = pgTable("revoked_creator_sessions", {
  tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [index("revoked_creator_sessions_expiry_idx").on(table.expiresAt)]);

const authAttempts = pgTable("auth_attempts", {
  key: varchar("key", { length: 64 }).primaryKey(),
  count: integer("count").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [index("auth_attempts_expiry_idx").on(table.expiresAt)]);

module.exports = {
  revokedCreatorSessions,
  authAttempts,
  users,
  creatorProfiles,
  creatorEarnings,
  supportPayments,
  paymentReconciliation,
  mockPayments,
  withdrawals,
  adminCredentials,
  ownerSetupInvites,
  adminAuditLogs,
  accountActivity,
  platformControls,
};
