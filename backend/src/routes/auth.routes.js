const express = require("express");

const {
  register,
  login,
  getMe,
  logout,
} = require("../controllers/auth.controller");

const { loadPlatformControls, requirePlatformAvailable } = require("../services/platform-controls");
const { protect } = require("../middleware/auth.middleware");

const { requestRegistrationEmail } = require("../services/registration-email");
const { limitAuthAttempts } = require("../services/auth-attempts");

const router = express.Router();

router.post("/logout", logout);
router.use(loadPlatformControls, requirePlatformAvailable);
router.post("/register/email", limitAuthAttempts("registration-email", 10, 300), requestRegistrationEmail);
router.post("/register", limitAuthAttempts("registration", 20, 300), register);
router.post("/login", limitAuthAttempts("creator-login", 20, 300), login);

router.get("/me", protect, getMe);

module.exports = router;
