const { createHash, randomUUID } = require("node:crypto");
const { lstat, mkdir, open, readFile, readdir, rename, unlink } = require("node:fs/promises");
const { homedir } = require("node:os");
const path = require("node:path");

const runIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const names = /^(?:backup|restore)-[0-9a-f-]{36}\.json$/;

async function operationsDirectory() {
  const scope = createHash("sha256").update(JSON.stringify([
    process.env.DB_HOST, Number(process.env.DB_PORT), process.env.DB_NAME,
  ])).digest("hex").slice(0, 20);
  const base = path.resolve(process.env.POYSHA_OPERATIONS_DIR || path.join(homedir(), ".poysha", "operations"));
  const directory = path.join(base, scope);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (const location of [base, directory]) {
    const info = await lstat(location);
    if (!info.isDirectory() || (info.mode & 0o077) !== 0 ||
        (process.getuid && info.uid !== process.getuid())) {
      throw new Error("The operations directory must be private and owned by the Poysha service account.");
    }
  }
  return directory;
}

async function readRecord(directory, name) {
  try {
    return JSON.parse(await readFile(path.join(directory, name), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function writeRecord(directory, name, data) {
  const target = path.join(directory, name);
  const temporary = `${target}.${randomUUID()}.tmp`;
  const file = await open(temporary, "wx", 0o600);
  try {
    try {
      await file.writeFile(JSON.stringify(data) + "\n");
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
}

async function readRuns(directory) {
  const namesOnDisk = (await readdir(directory)).filter((name) => names.test(name));
  const runs = [];
  for (let i = 0; i < namesOnDisk.length; i += 25) {
    runs.push(...await Promise.all(namesOnDisk.slice(i, i + 25).map((name) => readRecord(directory, name))));
  }
  return runs.filter(Boolean).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

module.exports = { operationsDirectory, readRecord, writeRecord, readRuns, runIdPattern };
