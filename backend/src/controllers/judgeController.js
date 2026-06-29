const Problem = require("../models/Problem");
const judge0Service = require("../services/judge0Service");


function cleanOutput(str) {
  return str
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line !== "")
    .join("\n")
    .trim();
}

exports.runCode = async (req, res) => {
  try {
    const { problemId, code } = req.body;

    const problem = await Problem.findOne({ problemId });
    if (!problem) {
      return res.status(404).json({
        success: false,
        message: "Problem not found",
      });
    }

    if (!problem.sampleTests || problem.sampleTests.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No sample test cases found for this problem.",
      });
    }

    const testResults = [];
    let allPassed = true;

    console.log(`Executing code for problem ${problemId} against ${problem.sampleTests.length} tests...`);


    for (let i = 0; i < problem.sampleTests.length; i++) {
      const test = problem.sampleTests[i];
      console.log(`Running sample test #${i + 1}...`);

      try {
        const execution = await judge0Service.runCode(code, test.input);


        const cleanedActual = cleanOutput(execution.stdout);
        const cleanedExpected = cleanOutput(test.output);
        const passed = cleanedActual === cleanedExpected && execution.statusId === 3;

        if (!passed) {
          allPassed = false;
        }

        testResults.push({
          testIndex: i + 1,
          input: test.input,
          expectedOutput: test.output,
          actualOutput: execution.stdout,
          status: execution.status,
          statusId: execution.statusId,
          compile_output: execution.compile_output,
          stderr: execution.stderr,
          passed,
          time: execution.time,
          memory: execution.memory,
        });
      } catch (err) {
        console.error(`Error executing sample test #${i + 1}:`, err.message);
        allPassed = false;
        testResults.push({
          testIndex: i + 1,
          input: test.input,
          expectedOutput: test.output,
          actualOutput: "",
          status: "Internal Execution Error",
          passed: false,
          error: err.message,
        });
      }
    }

    res.json({
      success: true,
      allPassed,
      results: testResults,
    });
  } catch (err) {
    console.error("Run Code Endpoint Error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during execution",
    });
  }
};
