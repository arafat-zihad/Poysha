const express = require("express");

const { getCreatorSupporters, getEarningsSummary } = require("../controllers/earnings.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/", protect, getEarningsSummary);
router.get("/supporters", protect, getCreatorSupporters);

module.exports = router;
