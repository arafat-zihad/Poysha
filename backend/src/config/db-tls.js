const { readFileSync } = require("node:fs");

const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
const host = process.env.DB_HOST || "";
const local = !host || localHosts.has(host) || host.startsWith("/");
const mode = process.env.DB_TLS_MODE || (local ? "disable" : "verify-full");
const caPath = process.env.DB_TLS_CA_FILE;

if (mode !== "disable" && mode !== "verify-full") {
  throw new Error("DB_TLS_MODE must be disable or verify-full.");
}
if (mode === "disable" && !local) {
  throw new Error("Remote PostgreSQL connections require DB_TLS_MODE=verify-full.");
}
if (mode === "verify-full" && !caPath) {
  throw new Error("Set DB_TLS_CA_FILE to a PostgreSQL CA bundle path or to system for verify-full.");
}

const ssl = mode === "verify-full" ? {
  rejectUnauthorized: true,
  ...(caPath === "system" ? {} : { ca: readFileSync(caPath, "utf8") }),
} : false;
const backupTlsEnv = mode === "verify-full"
  ? { PGSSLMODE: mode, PGSSLROOTCERT: caPath }
  : { PGSSLMODE: mode };

module.exports = { ssl, backupTlsEnv };
