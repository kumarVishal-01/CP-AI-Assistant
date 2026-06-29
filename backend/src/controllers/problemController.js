const Problem = require("../models/Problem");
const geminiService = require("../services/geminiService");
const scraperService = require("../services/scraperService");

exports.searchProblems = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {

      const problems = await Problem.find({}).limit(20);
      return res.json({ success: true, data: problems });
    }

    console.log(`Parsing query: "${q}"`);
    const mongoQuery = await geminiService.parseSearchQuery(q);
    console.log("Parsed MongoDB Query:", JSON.stringify(mongoQuery));

    const problems = await Problem.find(mongoQuery).limit(50);
    res.json({
      success: true,
      query: q,
      parsedQuery: mongoQuery,
      data: problems,
    });
  } catch (err) {
    console.error("Search Problems Error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to search problems",
    });
  }
};

exports.getProblemDetails = async (req, res) => {
  try {
    const { problemId } = req.params;
    let problem = await Problem.findOne({ problemId });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message: "Problem not found in index",
      });
    }


    if (!problem.statement) {
      console.log(`Statement cache miss. Scraping problem ${problemId}...`);


      const match = problemId.match(/^(\d+)([A-Z]\d*)$/);
      if (!match) {
        return res.status(400).json({
          success: false,
          message: "Invalid problem ID format. Must be like 1900A",
        });
      }

      const contestId = match[1];
      const index = match[2];

      const scrapedData = await scraperService.scrapeCodeforcesProblem(contestId, index);


      problem.title = scrapedData.title;
      problem.statement = scrapedData.statement;
      problem.inputSpecification = scrapedData.inputSpecification;
      problem.outputSpecification = scrapedData.outputSpecification;
      problem.sampleTests = scrapedData.sampleTests;
      problem.url = scrapedData.url;

      await problem.save();
      console.log(`Scraped and cached problem ${problemId} successfully.`);
    }

    res.json({
      success: true,
      data: problem,
    });
  } catch (err) {
    console.error(`Get Problem Details Error for ${req.params.problemId}:`, err);
    res.status(500).json({
      success: false,
      message: "Failed to load problem statement details",
    });
  }
};

exports.getRecommendations = async (req, res) => {
  try {
    const User = require("../models/User");
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const weakTags = user.weakTags || [];
    const solved = user.solvedProblems || [];


    const searchTags = weakTags.length > 0 ? weakTags : ["implementation", "greedy", "brute force"];


    const recommendations = await Problem.find({
      tags: { $in: searchTags },
      problemId: { $nin: solved },
      rating: { $ne: null }
    })
      .limit(10);

    res.json({
      success: true,
      recommendations,
    });
  } catch (err) {
    console.error("Get Recommendations Error:", err);
    res.status(500).json({ success: false, message: "Failed to get recommendations" });
  }
};

exports.getLearningPlan = async (req, res) => {
  try {
    const User = require("../models/User");
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const weakTags = user.weakTags || [];
    const solvedCount = user.solvedProblems ? user.solvedProblems.length : 0;
    const cfHandle = user.cfHandle || "Anonymous";

    const prompt = `You are a professional competitive programming mentor. 
A student named ${cfHandle} has solved ${solvedCount} problems in our app. 
Their weak topics identified by submissions: ${weakTags.join(", ") || "None yet (needs starting guidance)"}.

Generate a 4-week step-by-step competitive programming learning plan in clean markdown to help them strengthen these weak topics, recommend standard tags, suggest practice strategies, and outline target difficulty ratings (e.g. rating 800 to 1400).
Keep the tone encouraging, structured, and professional.`;

    const plan = await geminiService.askGemini(prompt);

    res.json({
      success: true,
      plan,
    });
  } catch (err) {
    console.error("Get Learning Plan Error:", err);
    res.status(500).json({ success: false, message: "Failed to generate learning plan" });
  }
};
