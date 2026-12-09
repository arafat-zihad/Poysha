const express = require("express");

const {
  checkUsernameAvailability,
  register,
  login,
  getMe,
  logout,
} = require("../controllers/auth.controller");

const { loadPlatformControls, requirePlatformAvailable } = require("../services/platform-controls");
const { protectWithProfile } = require("../middleware/auth.middleware");

const { limitAuthAttempts } = require("../services/auth-attempts");

const router = express.Router();

router.post("/logout", logout);
router.use(loadPlatformControls, requirePlatformAvailable);
router.get("/username-availability", limitAuthAttempts("username-availability", 60, 60), checkUsernameAvailability);
router.post("/register", limitAuthAttempts("registration", 20, 300), register);
router.post("/login", limitAuthAttempts("creator-login", 20, 300), login);

router.get("/me", protectWithProfile, getMe);

module.exports = router;
