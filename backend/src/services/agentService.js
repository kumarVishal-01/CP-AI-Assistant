const geminiService = require("./geminiService");

async function handleTask(task, payload, onChunk) {
  const { problemStatement, userCode, hintLevel, verdict, errorMessage, codeReview, runResults } = payload;
  switch (task) {
    case "review":
      return await geminiService.reviewCode(problemStatement, userCode);

    case "hint":
      return await geminiService.generateHint(problemStatement, userCode, hintLevel || 1, codeReview, runResults, onChunk);

    case "verdictAnalysis":
      return await geminiService.analyzeVerdict(problemStatement, userCode, verdict, errorMessage, onChunk);

    default:
      throw new Error(`Unknown agent task: ${task}`);
  }
}

module.exports = {
  handleTask,
};
