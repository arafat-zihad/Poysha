const { execFile } = require("node:child_process");
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { homedir } = require("node:os");
const path = require("node:path");
const { promisify } = require("node:util");
const { operationsDirectory, readRecord, writeRecord } = require("../src/services/operations-store");
const { readRecoveryHistory } = require("../src/services/system-health");

const exec = promisify(execFile);
const backend = path.resolve(__dirname, "..");
const jobs = [
  { label: "bd.poysha.recovery.backup", kind: "backup", schedule: { StartCalendarInterval: { Hour: 2, Minute: 0 } } },
  { label: "bd.poysha.recovery.restore", kind: "restore", schedule: { StartCalendarInterval: { Weekday: 0, Hour: 3, Minute: 0 } } },
  { label: "bd.poysha.recovery.alerts", kind: "alerts", schedule: { StartInterval: 1800, RunAtLoad: true } },
];

function plistValue(value) {
  if (typeof value === "string") {
    const escaped = value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return `<string>${escaped}</string>`;
  }
  if (typeof value === "number") return `<integer>${value}</integer>`;
  if (typeof value === "boolean") return value ? "<true/>" : "<false/>";
  if (Array.isArray(value)) return `<array>${value.map(plistValue).join("")}</array>`;
  return `<dict>${Object.entries(value).map(([key, entry]) => `<key>${key}</key>${plistValue(entry)}\n`).join("")}</dict>`;
}

async function install(directory) {
  const domain = `gui/${process.getuid()}`;
  await exec("/bin/launchctl", ["print", domain], { maxBuffer: 4 * 1024 * 1024 });
  const agents = path.join(homedir(), "Library", "LaunchAgents");
  const binaries = await Promise.all(["pg_dump", "pg_restore", "pg_ctl", "initdb"].map((name) =>
    exec("/usr/bin/which", [name]).then(({ stdout }) => path.dirname(stdout.trim()))));
  const launchPath = Array.from(new Set([...binaries, "/usr/bin", "/bin", "/usr/sbin", "/sbin"])).join(":");
  await mkdir(agents, { recursive: true, mode: 0o700 });
  for (const job of jobs) {
    const service = `${domain}/${job.label}`;
    const file = path.join(agents, job.label + ".plist");
    const options = {
      Label: job.label,
      ProgramArguments: [process.execPath, path.join(__dirname,
        job.kind === "alerts" ? "macos-recovery-schedule.js" : "database-recovery.js"), job.kind],
      WorkingDirectory: backend,
      EnvironmentVariables: {
        PATH: launchPath,
        POYSHA_RECOVERY_TRIGGER: "launchd",
        ...(process.env.POYSHA_OPERATIONS_DIR && { POYSHA_OPERATIONS_DIR: process.env.POYSHA_OPERATIONS_DIR }),
      },
      StandardOutPath: path.join(directory, job.label + ".log"),
      StandardErrorPath: path.join(directory, job.label + ".log"),
      ...job.schedule,
    };
    const plist = '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">' + plistValue(options) + "</plist>\n";
    const existing = await readFile(file, "utf8").catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    const running = await exec("/bin/launchctl", ["print", service]).then(({ stdout }) => stdout, () => null);
    if (running && existing === plist) continue;
    if (running && /\bpid = \d+/.test(running)) throw new Error(`${job.label} is running. Retry after it finishes.`);
    if (running) await exec("/bin/launchctl", ["bootout", service]);
    await writeFile(file, plist, { mode: 0o600 });
    await exec("/usr/bin/plutil", ["-lint", file]);
    await exec("/bin/launchctl", ["bootstrap", domain, file]);
    await exec("/bin/launchctl", ["print", service]);
  }
  const prior = await readRecord(directory, "automation.json");
  await writeRecord(directory, "automation.json", { installedAt: prior?.installedAt ?? new Date().toISOString() });
  console.log("Installed Poysha recovery LaunchAgents.");
}

async function sendAlerts(directory) {
  const filename = "alert-state.json";
  const { alerts } = await readRecoveryHistory();
  const previous = await readRecord(directory, filename);
  const ids = alerts.map(({ id }) => id);
  const newAlerts = alerts.filter(({ id }) => !previous?.ids.includes(id));
  if (newAlerts.length) {
    const script = `on run argv
      display notification (item 1 of argv) with title "Poysha recovery"
    end run`;
    await exec("/usr/bin/osascript", ["-e", script,
      newAlerts.map(({ message }) => message).join(" ")], { timeout: 10_000 });
  }
  if (JSON.stringify(ids) !== JSON.stringify(previous?.ids)) {
    await writeRecord(directory, filename, { ids });
  }
}

async function main() {
  const [action] = process.argv.slice(2);
  if (process.platform !== "darwin" || !["install", "alerts"].includes(action)) {
    throw new Error("Run this command on a Mac signed in to the desktop.");
  }
  const directory = await operationsDirectory();
  await (action === "install" ? install(directory) : sendAlerts(directory));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
