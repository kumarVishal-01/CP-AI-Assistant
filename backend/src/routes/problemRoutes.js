const express = require("express");
const router = express.Router();
const { searchProblems, getProblemDetails, getRecommendations, getLearningPlan } = require("../controllers/problemController");
const auth = require("../middleware/auth");

router.get("/search", searchProblems);
router.get("/details/:problemId", getProblemDetails);
router.get("/recommendations", auth, getRecommendations);
router.get("/learning-plan", auth, getLearningPlan);

module.exports = router;
