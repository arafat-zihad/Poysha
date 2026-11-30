const { execFile } = require("node:child_process");
const { createHash, randomUUID } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { lstat, mkdtemp, open, rename, rm, unlink } = require("node:fs/promises");
const path = require("node:path");
const { promisify } = require("node:util");
const { Client } = require("pg");
const { databaseOptions } = require("../src/config/db");
const { backupTlsEnv } = require("../src/config/db-tls");
const { operationsDirectory, readRuns, runIdPattern, writeRecord } = require("../src/services/operations-store");

const exec = promisify(execFile);
const commandTimeout = 30 * 60_000;
const controller = new AbortController();
const checkedTables = [
  "users", "creator_profiles", "creator_earnings", "support_payments", "payment_reconciliation",
  "mock_payments", "admin_credentials", "admin_audit_logs", "account_activity", "platform_controls", "withdrawals",
];
function countsQuery(tables) {
  return "SELECT " + tables.map((table) =>
    `(SELECT count(*)::text FROM public."${table}") AS "${table}"`).join(", ") +
    ', (SELECT count(*)::text FROM drizzle."__drizzle_migrations") AS migrations';
}

class RecoveryError extends Error {}

async function command(program, args, { password, timeout = commandTimeout, cleanup = false } = {}) {
  try {
    await exec(program, args, {
      env: {
        PATH: process.env.PATH, HOME: process.env.HOME, LC_ALL: "C", PGCONNECT_TIMEOUT: "5",
        ...(password && { PGPASSWORD: password, ...backupTlsEnv }),
      },
      timeout,
      signal: cleanup ? undefined : controller.signal,
    });
  } catch (error) {
    if (error.code === "ENOENT") throw new RecoveryError(`${program} is missing from PATH.`);
    if (controller.signal.aborted && !cleanup) throw new RecoveryError("The operation was interrupted.");
    throw new RecoveryError(`${program} failed${typeof error.code === "number" ? ` (exit ${error.code})` : ""}.`);
  }
}

async function digest(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file, { signal: controller.signal })) hash.update(chunk);
  return hash.digest("hex");
}

async function createBackup(directory, id) {
  const file = path.join(directory, `${id}.dump`);
  const partial = `${file}.partial`;
  const client = new Client({ ...databaseOptions, connectionTimeoutMillis: 5_000, query_timeout: commandTimeout });
  client.on("error", () => {});
  try {
    const handle = await open(partial, "wx", 0o600);
    await handle.close();
    await client.connect();
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const { rows: [{ snapshot }] } = await client.query("SELECT pg_export_snapshot() AS snapshot");
    const { rows: [counts] } = await client.query(countsQuery(checkedTables));
    const { host, port, user, database, password } = databaseOptions;
    if (/=|^postgres(?:ql)?:\/\//.test(database)) {
      throw new RecoveryError("Configure DB_NAME as a database name for backup.");
    }
    await command("pg_dump", [
      "--format=custom", "--no-password", "--lock-wait-timeout=10s",
      `--host=${host}`, `--port=${port}`, `--username=${user}`, `--dbname=${database}`,
      `--snapshot=${snapshot}`, `--file=${partial}`,
    ], { password });
    await client.query("COMMIT");

    const { size: bytes } = await lstat(partial);
    if (!bytes) throw new RecoveryError("The backup archive was empty.");
    const sha256 = await digest(partial);
    await rename(partial, file);
    return { bytes, sha256, counts };
  } finally {
    await client.end().catch(() => {});
    await unlink(partial).catch(() => {});
  }
}

async function verifyBackup(directory, backup) {
  const archive = path.join(directory, `${backup.id}.dump`);
  const info = await lstat(archive).catch((error) => {
    if (error.code === "ENOENT") throw new RecoveryError("The backup archive is missing.");
    throw error;
  });
  if (!info.isFile() || (info.mode & 0o077) !== 0 || info.size !== backup.bytes ||
      await digest(archive) !== backup.sha256) {
    throw new RecoveryError("The archive failed its size, permissions, or checksum check.");
  }

  const socket = await mkdtemp("/tmp/poysha-restore-");
  const data = path.join(socket, "data");
  const log = path.join(socket, "postgres.log");
  const user = "poysha_restore";
  const port = 5432;
  let initialized = false;
  try {
    await command("initdb", ["-D", data, "-U", user, "--no-locale", "--encoding=UTF8", "--auth=trust"], { timeout: 60_000 });
    initialized = true;
    await command("pg_ctl", [
      "-D", data, "-l", log, "-w", "-t", "30",
      "-o", `-c listen_addresses='' -k ${socket} -p ${port} -c unix_socket_permissions=0700`, "start",
    ], { timeout: 40_000 });
    await command("pg_restore", [
      "--single-transaction", "--no-owner", "--no-privileges", "--no-password",
      `--host=${socket}`, `--port=${port}`, `--username=${user}`, "--dbname=postgres", archive,
    ]);
    const target = new Client({ host: socket, port, user, database: "postgres", ssl: false, connectionTimeoutMillis: 5_000, query_timeout: commandTimeout });
    target.on("error", () => {});
    try {
      await target.connect();
      const tables = checkedTables.filter((table) => table !== "withdrawals" || backup.counts?.withdrawals !== undefined);
      const { rows: [counts] } = await target.query(countsQuery(tables));
      if (Object.entries(counts).some(([table, count]) => count !== backup.counts?.[table])) {
        throw new RecoveryError("Restored row counts differ from the backup snapshot.");
      }
      return { counts };
    } finally {
      await target.end().catch(() => {});
    }
  } finally {
    if (initialized) {
      const pid = await lstat(path.join(data, "postmaster.pid")).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
      if (pid) {
        await command("pg_ctl", ["-D", data, "-m", "fast", "-w", "-t", "30", "stop"], { cleanup: true, timeout: 40_000 });
      }
    }
    await rm(socket, { recursive: true, force: true });
  }
}

async function main() {
  const [kind, requestedId, ...extra] = process.argv.slice(2);
  if (extra.length || !["backup", "restore"].includes(kind) ||
      (requestedId && (kind !== "restore" || !runIdPattern.test(requestedId)))) {
    throw new RecoveryError("Use backup:create or backup:verify with an optional backup ID.");
  }
  const directory = await operationsDirectory();
  const id = randomUUID();
  const backup = kind === "restore" ? (await readRuns(directory)).find((run) =>
    run.kind === "backup" && run.status === "succeeded" && (!requestedId || run.id === requestedId)) : null;
  const filename = `${kind}-${id}.json`;
  const record = {
    id, kind, status: "running", startedAt: new Date().toISOString(),
    ...(kind === "restore" && { backupId: backup?.id ?? requestedId ?? null }),
  };
  await writeRecord(directory, filename, record);
  try {
    if (kind === "restore" && !backup) throw new RecoveryError("No matching successful backup was recorded.");
    const details = kind === "backup" ? await createBackup(directory, id) : await verifyBackup(directory, backup);
    await writeRecord(directory, filename, { ...record, ...details, status: "succeeded", finishedAt: new Date().toISOString() });
    console.log(kind === "backup" ? `Database backup created. ID ${id}` : `Isolated restore verified for backup ${backup.id}.`);
  } catch (error) {
    const failure = error instanceof RecoveryError ? error.message :
      controller.signal.aborted ? "The operation was interrupted." : "The database or private file operation failed.";
    await writeRecord(directory, filename, { ...record, status: "failed", failure, finishedAt: new Date().toISOString() });
    throw new RecoveryError(failure);
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => controller.abort());
}
main().catch((error) => {
  console.error(error instanceof RecoveryError ? error.message : "Could not access the private operations history.");
  process.exitCode = 1;
});
