const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("node:path");
const { isIP } = require("node:net");
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});
const authRoutes = require("./routes/auth.routes");
const profileRoutes = require("./routes/profile.routes");
const earningsRoutes = require("./routes/earnings.routes");
const withdrawalRoutes = require("./routes/withdrawal.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const mockPaymentRoutes = require("./routes/mock-payment.routes");
const adminRoutes = require("./routes/admin.routes");
const mobileRoutes = require("./routes/mobile.routes");
const { loadPlatformControls, requirePlatformAvailable } = require("./services/platform-controls");
const { startHealthMonitor } = require("./services/system-health");
const app = express();
const trustedProxies = (process.env.TRUSTED_PROXY_CIDRS || "").split(",").map((cidr) => cidr.trim()).filter(Boolean);
for (const proxy of trustedProxies) {
  const [address, prefix, extra] = proxy.split("/");
  const family = isIP(address);
  if (!family || extra !== undefined || (prefix !== undefined &&
      (!/^\d{1,3}$/.test(prefix) || Number(prefix) < 1 || Number(prefix) > (family === 4 ? 32 : 128)))) {
    throw new Error("TRUSTED_PROXY_CIDRS must contain IP addresses or nonzero CIDR ranges.");
  }
}
if (trustedProxies.length) app.set("trust proxy", trustedProxies);

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be configured.");
}

let frontendOrigin;
try {
  const frontendUrl = new URL(process.env.FRONTEND_URL);
  if (!["http:", "https:"].includes(frontendUrl.protocol)) {
    throw new Error();
  }
  frontendOrigin = frontendUrl.origin;
} catch {
  throw new Error("FRONTEND_URL must be a valid HTTP or HTTPS URL.");
}

const allowedOrigins = [frontendOrigin];
if (process.env.NODE_ENV !== "production") {
  const alternate = new URL(frontendOrigin);
  if (["localhost", "127.0.0.1"].includes(alternate.hostname)) {
    alternate.hostname = alternate.hostname === "localhost" ? "127.0.0.1" : "localhost";
    allowedOrigins.push(alternate.origin);
  }
}
app.locals.frontendOrigins = allowedOrigins;

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.get("/api/health/live", (_req, res) => {
  res.set("Cache-Control", "no-store").json({ data: { alive: true } });
});
app.get("/api/platform/status", loadPlatformControls, (req, res) => {
  const { maintenance } = req.platformControls;
  res.json({ data: { maintenance } });
});
const platformGate = [loadPlatformControls, requirePlatformAvailable];
app.use("/api/auth", authRoutes);
app.use("/api/creator/profile", profileRoutes);
app.use("/api/creator/earnings", platformGate, earningsRoutes);
app.use("/api/creator/withdrawals", platformGate, withdrawalRoutes);
app.use("/api/creator/analytics", platformGate, analyticsRoutes);
app.use("/api/mock-payments", platformGate, mockPaymentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/mobile", mobileRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Poysha API is running!",
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "The request body contains invalid JSON." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "The request body is too large." });
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ message: "The server could not process the request." });
  }
  console.error("Unhandled API error:", error.cause?.code ?? error.code ?? error.name);
  return res.status(500).json({ message: "Something went wrong. Please try again." });
});

const PORT = process.env.PORT || 5001;

const server = app.listen(PORT, () => {
  const stopHealthMonitor = startHealthMonitor();
  if (stopHealthMonitor) server.once("close", stopHealthMonitor);
  console.log(`Server running on http://localhost:${PORT}`);
});
