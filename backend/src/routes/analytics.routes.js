const express = require("express");
const { getCreatorAnalytics } = require("../controllers/analytics.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/", protect, getCreatorAnalytics);

module.exports = router;
