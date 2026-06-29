const express = require("express");
const router = express.Router();
const { reviewCode, getHint, analyzeVerdict, getChatHistory, sendMessage } = require("../controllers/aiController");
const auth = require("../middleware/auth");

router.post("/review", auth, reviewCode);
router.post("/hint", auth, getHint);
router.post("/verdict-analysis", auth, analyzeVerdict);
router.get("/chat/:problemId", auth, getChatHistory);
router.post("/chat", auth, sendMessage);

module.exports = router;
