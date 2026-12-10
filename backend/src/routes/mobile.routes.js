const express = require("express");
const auth = require("./auth.routes");
const { updateProfile } = require("../controllers/profile.controller");
const { getCreatorAnalytics } = require("../controllers/analytics.controller");
const { protect } = require("../middleware/auth.middleware");
const { loadPlatformControls, requirePlatformAvailable } = require("../services/platform-controls");

const router = express.Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (req.get("origin") || req.get("sec-fetch-site")) {
    return res.status(403).json({ message: "Use the Poysha mobile app for this request." });
  }
  res.locals.mobileCreator = true;
  next();
});
router.use("/auth", auth);
router.use(loadPlatformControls, requirePlatformAvailable);
router.patch("/profile", protect, updateProfile);
router.get("/analytics", protect, getCreatorAnalytics);

module.exports = router;
