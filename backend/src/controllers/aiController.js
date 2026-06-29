const Chat = require("../models/Chat");
const Problem = require("../models/Problem");
const agentService = require("../services/agentService");
const geminiService = require("../services/geminiService");


exports.getHint = async (req, res) => {
  try {
    const { problemId, code, hintLevel, codeReview, runResults } = req.body;
    const userId = req.user.id;

    const problem = await Problem.findOne({ problemId });
    if (!problem) {
      return res.status(404).json({ success: false, message: "Problem not found" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let chat = await Chat.findOne({ userId, problemId });
    if (!chat) {
      chat = new Chat({ userId, problemId, messages: [] });
    }

    chat.messages.push({
      role: "user",
      content: `I'm stuck. Can I get a Level ${hintLevel} hint?`,
    });
    await chat.save();

    const hint = await agentService.handleTask(
      "hint",
      {
        problemStatement: problem.statement,
        userCode: code,
        hintLevel: parseInt(hintLevel) || 1,
        codeReview,
        runResults,
      },
      (chunk) => {
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }
    );

    chat.messages.push({
      role: "model",
      content: hint,
    });
    await chat.save();

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("Get Hint Error:", err);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message || "Failed to generate hint" })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ success: false, message: "Failed to generate hint" });
    }
  }
};


exports.reviewCode = async (req, res) => {
  try {
    const { problemId, code } = req.body;

    const problem = await Problem.findOne({ problemId });
    if (!problem) {
      return res.status(404).json({ success: false, message: "Problem not found" });
    }

    const review = await agentService.handleTask("review", {
      problemStatement: problem.statement,
      userCode: code,
    });

    res.json({
      success: true,
      review,
    });
  } catch (err) {
    console.error("Review Code Error:", err);
    res.status(500).json({ success: false, message: "Failed to generate review" });
  }
};


exports.analyzeVerdict = async (req, res) => {
  try {
    const { problemId, code, verdict, errorMessage } = req.body;

    const problem = await Problem.findOne({ problemId });
    if (!problem) {
      return res.status(404).json({ success: false, message: "Problem not found" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    await agentService.handleTask(
      "verdictAnalysis",
      {
        problemStatement: problem.statement,
        userCode: code,
        verdict,
        errorMessage,
      },
      (chunk) => {
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }
    );

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("Analyze Verdict Error:", err);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message || "Failed to analyze verdict" })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ success: false, message: "Failed to analyze verdict" });
    }
  }
};


exports.getChatHistory = async (req, res) => {
  try {
    const { problemId } = req.params;
    const userId = req.user.id;

    const chat = await Chat.findOne({ userId, problemId });
    res.json({
      success: true,
      messages: chat ? chat.messages : [],
    });
  } catch (err) {
    console.error("Get Chat History Error:", err);
    res.status(500).json({ success: false, message: "Failed to retrieve chat history" });
  }
};


exports.sendMessage = async (req, res) => {
  try {
    const { problemId, message, code, codeReview, runResults } = req.body;
    const userId = req.user.id;

    const problem = await Problem.findOne({ problemId });
    if (!problem) {
      return res.status(404).json({ success: false, message: "Problem not found" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let chat = await Chat.findOne({ userId, problemId });
    if (!chat) {
      chat = new Chat({ userId, problemId, messages: [] });
    }

    chat.messages.push({ role: "user", content: message });
    await chat.save();

    const historyString = chat.messages
      .map((m) => `${m.role === "user" ? "Student" : "Coach"}: ${m.content}`)
      .join("\n");

    const reply = await geminiService.generateChatReply(
      problem,
      historyString,
      message,
      code,
      codeReview,
      runResults,
      (chunk) => {
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }
    );

    chat.messages.push({ role: "model", content: reply });
    await chat.save();

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("Send Message Error:", err);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message || "Failed to send message" })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ success: false, message: "Failed to send message" });
    }
  }
};
