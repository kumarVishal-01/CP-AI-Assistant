const Submission = require("../models/Submission");
const User = require("../models/User");
const Problem = require("../models/Problem");
const axios = require("axios");

exports.submitSolution = async (req, res) => {
  try {
    const { problemId, code, languageId = "80" } = req.body;
    const userId = req.user.id;


    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (!user.cfHandle) {
      return res.status(400).json({
        success: false,
        message: "Codeforces handle is not configured in your profile settings.",
      });
    }

    const problem = await Problem.findOne({ problemId });
    if (!problem) {
      return res.status(404).json({ success: false, message: "Problem not found" });
    }


    const match = problemId.match(/^(\d+)([A-Z]\d*)$/);
    if (!match) {
      return res.status(400).json({ success: false, message: "Invalid problem ID format" });
    }
    const contestId = match[1];
    const problemIndex = match[2];

    console.log(`Checking Codeforces submissions for user: ${user.cfHandle}, problem: ${problemId}`);


    const response = await axios.get(
      `https://codeforces.com/api/user.status?handle=${user.cfHandle}&from=1&count=10`
    );

    if (response.data.status !== "OK") {
      return res.status(500).json({
        success: false,
        message: "Failed to fetch submission status from Codeforces API. Please try again later.",
      });
    }

    const submissions = response.data.result;
    const cfSubmission = submissions.find(
      (sub) =>
        sub.problem.contestId === parseInt(contestId) &&
        sub.problem.index === problemIndex
    );

    if (!cfSubmission) {
      return res.status(404).json({
        success: false,
        message: "No submission found on Codeforces for this problem. Please paste and submit your code on Codeforces first, then click Check Verdict.",
      });
    }


    const nowSecs = Math.floor(Date.now() / 1000);
    if (nowSecs - cfSubmission.creationTimeSeconds > 300) {
      return res.status(404).json({
        success: false,
        message: "No recent submission found on Codeforces for this problem. Did you submit on Codeforces just now?",
      });
    }


    if (cfSubmission.verdict === "TESTING") {
      return res.json({
        success: true,
        isTesting: true,
        message: "Codeforces is still judging your solution. Please wait a few seconds and try again.",
      });
    }


    let dbSubmission = await Submission.findOne({ cfSubmissionId: cfSubmission.id.toString() });
    if (!dbSubmission) {
      dbSubmission = new Submission({
        userId: user._id,
        problemId,
        code,
        verdict: cfSubmission.verdict,
        language: languageId === "80" ? "C++20" : "C++17",
        cfSubmissionId: cfSubmission.id.toString(),
        time: cfSubmission.timeConsumedMillis || 0,
        memory: Math.round(cfSubmission.memoryConsumedBytes / 1024) || 0,
      });
      await dbSubmission.save();


      if (cfSubmission.verdict === "OK") {
        if (!user.solvedProblems.includes(problemId)) {
          user.solvedProblems.push(problemId);
          await user.save();
        }
      } else {

        problem.tags.forEach((tag) => {
          if (!user.weakTags.includes(tag)) {
            user.weakTags.push(tag);
          }
        });
        await user.save();
      }
    }

    res.json({
      success: true,
      isTesting: false,
      submission: dbSubmission,
    });
  } catch (err) {
    console.error("Submit Verification Error:", err);
    res.status(500).json({
      success: false,
      message: err.message || "Failed to verify Codeforces submission status",
    });
  }
};

exports.getSubmissions = async (req, res) => {
  try {
    const userId = req.user.id;
    const submissions = await Submission.find({ userId }).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: submissions,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to fetch submissions" });
  }
};
