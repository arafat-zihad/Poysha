const { eq } = require("drizzle-orm");
const { db } = require("../config/db");
const { platformControls } = require("../db/schema");

const maintenanceMessage = "Poysha is temporarily down for maintenance.";
const checkoutMessage = "Support checkout is temporarily paused.";
const registrationsMessage = "Creator registration is temporarily paused.";

async function readControls(connection = db, lock) {
  const query = connection.select({
    registrationsOpen: platformControls.registrationsOpen,
    checkoutPolicy: platformControls.checkoutPolicy,
    maintenance: platformControls.maintenance,
    version: platformControls.version,
  }).from(platformControls).where(eq(platformControls.id, 1));
  const [settings] = await (lock ? query.for(lock) : query);
  if (!settings) throw new Error("Platform controls are not initialized.");
  return settings;
}

async function requirePlatformAvailable(req, res, next) {
  if (req.platformControls.maintenance) {
    return respondToMaintenance(res);
  }
  next();
}

function respondToMaintenance(res) {
  return res.status(503).set("Retry-After", "120").json({ message: maintenanceMessage });
}

function respondToUnavailableControls(res, error) {
  console.error("Platform controls unavailable:", error.cause?.code ?? error.code ?? error.name);
  return res.status(503).json({ message: "Platform availability could not be checked. Please try again shortly." });
}

async function loadPlatformControls(req, res, next) {
  res.set("Cache-Control", "no-store");
  try {
    req.platformControls = await readControls();
  } catch (error) {
    return respondToUnavailableControls(res, error);
  }
  next();
}

module.exports = {
  readControls, loadPlatformControls, requirePlatformAvailable, respondToMaintenance, respondToUnavailableControls,
  maintenanceMessage, checkoutMessage, registrationsMessage,
};
