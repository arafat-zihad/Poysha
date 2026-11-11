const express = require("express");

const { getEarningsSummary } = require("../controllers/earnings.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/", protect, getEarningsSummary);

module.exports = router;
