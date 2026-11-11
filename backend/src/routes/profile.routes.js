const express = require("express");

const {
  updateProfile,
  getProfile,
} = require("../controllers/profile.controller");

const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/", protect, getProfile);
router.patch("/", protect, updateProfile);

module.exports = router;
