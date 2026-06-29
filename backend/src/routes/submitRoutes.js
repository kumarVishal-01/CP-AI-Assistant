const express = require("express");
const router = express.Router();
const { submitSolution, getSubmissions } = require("../controllers/submitController");
const auth = require("../middleware/auth");

router.post("/submit", auth, submitSolution);
router.get("/history", auth, getSubmissions);

module.exports = router;
