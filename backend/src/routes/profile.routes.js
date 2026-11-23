const express = require("express");

const {
  updateProfile,
  getProfile,
  getPublicProfile,
} = require("../controllers/profile.controller");

const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/:username", getPublicProfile);
router.get("/", protect, getProfile);
router.patch("/", protect, updateProfile);

module.exports = router;
