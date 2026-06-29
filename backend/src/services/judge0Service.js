const axios = require("axios");

async function runCode(sourceCode, stdin) {
  const hasKey = process.env.JUDGE0_API_KEY && process.env.JUDGE0_API_KEY !== "your_rapidapi_judge0_key_here";

  if (!hasKey) {
    console.log("No Judge0 key found. Running C++ solution locally...");
    const { runLocalCPP } = require("./localRunnerService");
    return await runLocalCPP(sourceCode, stdin);
  }

  try {
    const headers = {
      "Content-Type": "application/json",
    };

    headers["x-rapidapi-key"] = process.env.JUDGE0_API_KEY;
    headers["x-rapidapi-host"] = process.env.JUDGE0_API_HOST || "judge0-ce.p.rapidapi.com";

    const host = "https://judge0-ce.p.rapidapi.com";


    const response = await axios.post(
      `${host}/submissions?base64_encoded=false`,
      {
        language_id: 54,
        source_code: sourceCode,
        stdin: stdin || "",
      },
      { headers }
    );

    const { token } = response.data;
    if (!token) {
      throw new Error("Failed to receive token from Judge0");
    }


    let statusId = 1;
    let result = null;
    const maxAttempts = 15;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {

      await new Promise((resolve) => setTimeout(resolve, 1000));

      const statusResponse = await axios.get(
        `${host}/submissions/${token}?base64_encoded=false`,
        { headers }
      );

      result = statusResponse.data;
      statusId = result.status.id;

      if (statusId > 2) {

        break;
      }
    }

    if (statusId <= 2) {
      throw new Error("Execution timed out in Judge0 queue");
    }


    return {
      status: result.status.description,
      statusId: statusId,
      stdout: result.stdout || "",
      stderr: result.stderr || "",
      compile_output: result.compile_output || "",
      time: result.time ? parseFloat(result.time) * 1000 : 0,
      memory: result.memory || 0,
    };
  } catch (err) {
    console.error("Judge0 Service Error:", err.message);
    throw err;
  }
}

module.exports = {
  runCode,
};
