const {
  pgTable,
  bigint,
  varchar,
  text,
  numeric,
  timestamp,
  check,
  uniqueIndex,
} = require("drizzle-orm/pg-core");

const { sql } = require("drizzle-orm");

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
  ],
);

const creatorEarnings = pgTable(
  "creator_earnings",
  {
    id: bigint("id", { mode: "number" })
      .generatedAlwaysAsIdentity()
      .primaryKey(),

    creatorProfileId: bigint("creator_profile_id", { mode: "number" })
      .notNull()
      .references(() => creatorProfiles.id, { onDelete: "cascade" }),

    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),

    status: varchar("status", { length: 20 }).notNull().default("pending"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("creator_earnings_amount_check", sql`${table.amount} >= 0`),
    check(
      "creator_earnings_status_check",
      sql`${table.status} IN ('pending', 'available', 'paid')`,
    ),
  ],
);

module.exports = {
  users,
  creatorProfiles,
  creatorEarnings,
};
