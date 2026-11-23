const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("node:path");
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});
const { pool } = require("./config/db");
const authRoutes = require("./routes/auth.routes");
const profileRoutes = require("./routes/profile.routes");
const earningsRoutes = require("./routes/earnings.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const mockPaymentRoutes = require("./routes/mock-payment.routes");
const app = express();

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

app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/creator/profile", profileRoutes);
app.use("/api/creator/earnings", earningsRoutes);
app.use("/api/creator/analytics", analyticsRoutes);
app.use("/api/mock-payments", mockPaymentRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Poysha API is running!",
  });
});

app.get("/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      message: "PostgreSQL connected successfully!",
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error("Database connection failed:", error.message);

    const message =
      error.code === "28P01"
        ? "Database authentication failed. Check DB_USER and DB_PASSWORD in backend/.env."
        : error.code === "3D000"
          ? "The configured PostgreSQL database does not exist. Check DB_NAME in backend/.env."
          : "Database connection failed.";

    res.status(503).json({
      message,
    });
  }
});

const PORT = process.env.PORT || 5001;

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
