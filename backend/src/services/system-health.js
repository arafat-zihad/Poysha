const { lstat } = require("node:fs/promises");
const path = require("node:path");
const { Client } = require("pg");
const { databaseOptions } = require("../config/db");
const { checkChokhReporting } = require("./chokh-analytics");
const { operationsDirectory, readRecord, readRuns, writeRecord } = require("./operations-store");

const intervalMs = 30_000;
const healthFile = "health.json";
const onDemand = process.env.HEALTH_MONITOR_MODE === "on-demand";
let snapshot;
let pending;
let storageWarning = false;

async function checkPostgres() {
  const client = new Client({ ...databaseOptions, connectionTimeoutMillis: 2_500, query_timeout: 2_500 });
  client.on("error", () => {});
  try {
    await client.connect();
    await client.query("SELECT 1");
    return "healthy";
  } finally {
    await client.end().catch(() => {});
  }
}

async function check(probe, previous) {
  const start = performance.now();
  let status;
  try {
    status = await probe();
  } catch {
    status = "unavailable";
  }
  const checkedAt = new Date().toISOString();
  return {
    status,
    checkedAt,
    latencyMs: status === "healthy" ? Math.round(performance.now() - start) : null,
    lastSuccessAt: status === "healthy" ? checkedAt : previous?.lastSuccessAt ?? null,
    failingSince: status === "unavailable" ? previous?.failingSince ?? checkedAt : null,
    lastFailureAt: status === "unavailable" ? checkedAt : previous?.lastFailureAt ?? null,
  };
}

function warnStorage(error) {
  if (!storageWarning) console.error("Could not store operations history:", error.code ?? error.name);
  storageWarning = true;
}

async function sample() {
  let directory;
  let prior = snapshot;
  try {
    directory = await operationsDirectory();
    if (!prior) prior = await readRecord(directory, healthFile);
  } catch (error) {
    warnStorage(error);
  }
  const [api, postgres, chokh] = await Promise.all([
    check(() => "healthy", prior?.api),
    check(checkPostgres, prior?.postgres),
    check(checkChokhReporting, prior?.chokh),
  ]);
  snapshot = { api, postgres, chokh, uptimeSeconds: Math.floor(process.uptime()) };
  if (directory) {
    try {
      await writeRecord(directory, healthFile, snapshot);
      storageWarning = false;
    } catch (error) {
      warnStorage(error);
    }
  }
  return snapshot;
}

function refreshHealth() {
  pending ??= sample().finally(() => { pending = undefined; });
  return pending;
}

function startHealthMonitor() {
  if (onDemand) return;
  void refreshHealth();
  const timer = setInterval(() => void refreshHealth(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

async function readSystemHealth() {
  const current = !onDemand && snapshot ? snapshot : await refreshHealth();
  return { ...current, uptimeSeconds: Math.floor(process.uptime()), historyStorageAvailable: !storageWarning };
}

async function summarizeRun(directory, run) {
  if (!run) return null;
  const {
    id, kind, status, startedAt, finishedAt, backupId, bytes, failure, counts,
  } = run;
  let archiveAvailable;
  if (kind === "backup" && status === "succeeded") {
    try {
      const info = await lstat(path.join(directory, `${id}.dump`));
      archiveAvailable = info.isFile() && info.size === bytes && (info.mode & 0o077) === 0;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      archiveAvailable = false;
    }
  }
  return { id, kind, status, startedAt, finishedAt, backupId, bytes, failure, counts, archiveAvailable };
}

async function readRecoveryHistory() {
  const directory = await operationsDirectory();
  const runs = await readRuns(directory);
  const backups = runs.filter((run) => run.kind === "backup");
  const restores = runs.filter((run) => run.kind === "restore");
  const latestBackup = await summarizeRun(directory, backups.find((run) => run.status === "succeeded"));
  const latestVerification = await summarizeRun(directory, restores.find((run) => run.status === "succeeded"));
  return {
    checkedAt: new Date().toISOString(),
    latestBackup,
    latestVerification,
    recent: await Promise.all(runs.slice(0, 12).map((run) => summarizeRun(directory, run))),
  };
}

module.exports = { startHealthMonitor, readSystemHealth, readRecoveryHistory };
