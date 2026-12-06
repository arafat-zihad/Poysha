const path = require("node:path");
require("dotenv").config({
  path: path.resolve(__dirname, "../../.env"),
});

const { Pool } = require("pg");
const { drizzle } = require("drizzle-orm/node-postgres");

const requiredVariables = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
];
const missingVariables = requiredVariables.filter(
  (name) => process.env[name] === undefined || process.env[name] === "",
);

if (missingVariables.length > 0) {
  throw new Error(
    `Missing required database environment variables: ${missingVariables.join(", ")}`,
  );
}

const port = Number(process.env.DB_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("DB_PORT must be an integer between 1 and 65535.");
}

const configuredTimeout = process.env.DB_CONNECTION_TIMEOUT_MS?.trim();
const connectionTimeoutMillis = configuredTimeout
  ? Number(configuredTimeout)
  : (process.env.NODE_ENV === "production" ? 10_000 : 0);
if (configuredTimeout && (!/^\d+$/.test(configuredTimeout) ||
    connectionTimeoutMillis < 1 || connectionTimeoutMillis > 2_147_483_647)) {
  throw new Error("DB_CONNECTION_TIMEOUT_MS must be an integer between 1 and 2147483647.");
}

const { ssl } = require("./db-tls");

const databaseOptions = {
  host: process.env.DB_HOST,
  port,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl,
};
const pool = new Pool({ ...databaseOptions, connectionTimeoutMillis });

const db = drizzle({
  client: pool,
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL error:", err);
});

module.exports = { pool, db, databaseOptions };
