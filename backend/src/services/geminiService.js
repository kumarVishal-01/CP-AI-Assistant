const { GoogleGenerativeAI } = require("@google/generative-ai");
const axios = require("axios");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const flashModel = genAI.getGenerativeModel({
  model: process.env.GEMINI_FLASH_MODEL || "gemini-1.5-flash",
});

async function askOpenAICompatible(modelName, prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  const apiBase = process.env.OPENAI_API_BASE || "https://openrouter.ai/api/v1";
  
  try {
    const response = await axios.post(
      `${apiBase}/chat/completions`,
      {
        model: modelName,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 4096, // Set to 4096 to allow full solutions without truncation
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: apiKey ? `Bearer ${apiKey}` : undefined,
        },
        timeout: 90000, // Timeout after 90 seconds to prevent connection hangs
      }
    );
    return response.data.choices[0].message.content;
  } catch (err) {
    console.error(`Error calling OpenAI-compatible API (${modelName}):`, err.response?.data || err.message);
    throw err;
  }
}

async function askOpenAICompatibleStream(modelName, prompt, onChunk) {
  const apiKey = process.env.OPENAI_API_KEY;
  const apiBase = process.env.OPENAI_API_BASE || "https://openrouter.ai/api/v1";
  
  try {
    const response = await axios.post(
      `${apiBase}/chat/completions`,
      {
        model: modelName,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 4096, // Set to 4096 to allow full solutions without truncation
        stream: true,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: apiKey ? `Bearer ${apiKey}` : undefined,
        },
        responseType: "stream",
        timeout: 90000,
      }
    );

    let fullText = "";
    let buffer = "";
    
    return new Promise((resolve, reject) => {
      response.data.on("data", (chunk) => {
        buffer += chunk.toString();
        let boundary = buffer.indexOf("\n");
        while (boundary !== -1) {
          const line = buffer.substring(0, boundary).trim();
          buffer = buffer.substring(boundary + 1);
          boundary = buffer.indexOf("\n");
          
          if (line.startsWith("data:")) {
            const dataStr = line.substring(5).trim();
            if (dataStr === "[DONE]") {
              continue;
            }
            try {
              const parsed = JSON.parse(dataStr);
              const text = parsed.choices[0]?.delta?.content || "";
              if (text) {
                fullText += text;
                if (onChunk) onChunk(text);
              }
            } catch (e) {
              // chunk could be incomplete
            }
          }
        }
      });

      response.data.on("end", () => {
        if (buffer.trim().startsWith("data:")) {
          const dataStr = buffer.substring(5).trim();
          if (dataStr !== "[DONE]") {
            try {
              const parsed = JSON.parse(dataStr);
              const text = parsed.choices[0]?.delta?.content || "";
              if (text) {
                fullText += text;
                if (onChunk) onChunk(text);
              }
            } catch (e) {}
          }
        }
        resolve(fullText);
      });

      response.data.on("error", (err) => {
        reject(err);
      });
    });
  } catch (err) {
    if (err.response && err.response.data && typeof err.response.data.on === "function") {
      try {
        const errorBody = await new Promise((resolve) => {
          let body = "";
          err.response.data.on("data", (chunk) => { body += chunk.toString(); });
          err.response.data.on("end", () => resolve(body));
        });
        console.error(`Error calling OpenAI-compatible stream API (${modelName}):`, errorBody);
      } catch (e) {
        console.error(`Error calling OpenAI-compatible stream API (${modelName}):`, err.message);
      }
    } else {
      console.error(`Error calling OpenAI-compatible stream API (${modelName}):`, err.response?.data || err.message);
    }
    throw err;
  }
}

function extractJSON(text) {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(text);
  } catch (err) {
    console.error("Failed to parse JSON from Gemini response:", text);
    return null;
  }
}

async function askGemini(modelInstance, prompt) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.includes("your_key")) {
      throw new Error("No valid Gemini API key configured.");
    }
    const result = await modelInstance.generateContent(prompt);
    return result.response.text();
  } catch (err) {
    console.warn("Gemini API error, falling back to OpenRouter:", err.message);
    return await askOpenAICompatible("google/gemini-2.5-flash", prompt);
  }
}

async function askGeminiStream(modelInstance, prompt, onChunk) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.includes("your_key")) {
      throw new Error("No valid Gemini API key configured.");
    }
    const result = await modelInstance.generateContentStream(prompt);
    let fullText = "";
    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      fullText += chunkText;
      if (onChunk) onChunk(chunkText);
    }
    return fullText;
  } catch (err) {
    console.warn("Gemini API stream error, falling back to OpenRouter:", err.message);
    return await askOpenAICompatibleStream("google/gemini-2.5-flash", prompt, onChunk);
  }
}


async function parseSearchQuery(query) {
  const prompt = `You are a competitive programming search assistant.
Your task is to parse a search query into a valid MongoDB query object.
The collection contains competitive programming problems with these fields:
- rating (Number: rating, e.g. 1500)
- tags (Array of Strings: tags, e.g. ["dsu", "graphs", "greedy"])
- title (String: problem name)

Common tags in Codeforces:
dsu, graphs, greedy, dp, math, sortings, strings, binary search, two pointers, bitmasks, combinatorics, constructive algorithms, dfs and similar, geometry, hashing, implementation, number theory, probabilities, shortest paths, trees.

Colloquial term mappings:
"dynamic programming" -> "dp"
"disjoint set union" -> "dsu"
"graph" -> "graphs"
"binary search" -> "binary search"
"tree" -> "trees"

Return ONLY a valid JSON object representing the MongoDB filter. Do not include markdown code block syntax (\`\`\`json) or any explanations.

Examples:
Query: "DSU problems around 1500"
Output: { "tags": "dsu", "rating": { "$gte": 1400, "$lte": 1600 } }

Query: "Graph problems under 1400"
Output: { "tags": "graphs", "rating": { "$lt": 1400 } }

Query: "Binary Search"
Output: { "tags": "binary search" }

Query: "Greedy and math rated 1600"
Output: { "$and": [{ "tags": "greedy" }, { "tags": "math" }], "rating": 1600 }

Now parse the query: "${query}"
Output:`;

  const responseText = await askGemini(flashModel, prompt);
  return extractJSON(responseText) || {};
}


function formatCodeContext(userCode, codeReview, runResults) {
  let context = "";
  
  if (userCode) {
    context += `\nStudent's Current Code:\n\`\`\`cpp\n${userCode}\n\`\`\`\n`;
  }
  
  if (codeReview) {
    context += `\nCode Review Context:\n`;
    if (codeReview.summary) context += `- Summary: ${codeReview.summary}\n`;
    if (codeReview.logicErrors && codeReview.logicErrors.length && codeReview.logicErrors[0] !== 'None') {
      context += `- Logic Errors: ${Array.isArray(codeReview.logicErrors) ? codeReview.logicErrors.join(", ") : codeReview.logicErrors}\n`;
    }
    if (codeReview.complexityAnalysis) context += `- Complexity Analysis: ${codeReview.complexityAnalysis}\n`;
    if (codeReview.overflowRisks && codeReview.overflowRisks.length && codeReview.overflowRisks[0] !== 'None') {
      context += `- Overflow Risks: ${Array.isArray(codeReview.overflowRisks) ? codeReview.overflowRisks.join(", ") : codeReview.overflowRisks}\n`;
    }
    if (codeReview.edgeCases && codeReview.edgeCases.length && codeReview.edgeCases[0] !== 'None') {
      context += `- Edge Cases: ${Array.isArray(codeReview.edgeCases) ? codeReview.edgeCases.join(", ") : codeReview.edgeCases}\n`;
    }
    if (codeReview.suggestions && codeReview.suggestions.length && codeReview.suggestions[0] !== 'None') {
      context += `- Suggestions: ${Array.isArray(codeReview.suggestions) ? codeReview.suggestions.join(", ") : codeReview.suggestions}\n`;
    }
  }

  if (runResults) {
    context += `\nLocal Execution Results:\n`;
    context += `- All Sample Tests Passed: ${runResults.allPassed ? "YES" : "NO"}\n`;
    if (runResults.results && runResults.results.length) {
      runResults.results.forEach((r) => {
        if (!r.passed) {
          context += `  * Failed Test Case #${r.testIndex}:\n`;
          context += `    - Input: ${r.input ? r.input.trim() : "N/A"}\n`;
          context += `    - Expected Output: ${r.expectedOutput ? r.expectedOutput.trim() : "N/A"}\n`;
          context += `    - Actual Output: ${r.actualOutput ? r.actualOutput.trim() : "N/A"}\n`;
          if (r.stderr) context += `    - Stderr: ${r.stderr.trim()}\n`;
          if (r.compile_output) context += `    - Compile Output: ${r.compile_output.trim()}\n`;
          if (r.status) context += `    - Status: ${r.status}\n`;
        }
      });
    }
  }
  
  return context;
}


async function generateHint(problemStatement, userCode, hintLevel, codeReview, runResults, onChunk) {
  const contextBlock = formatCodeContext(userCode, codeReview, runResults);
  const prompt = `You are a world-class competitive programming coach.

A student is working on this problem.

Problem Statement:
${problemStatement}
${contextBlock}

You need to respond according to the requested assistance level.

Level Definitions:

Level 1 - Concept & Idea
- Explain only the core concept, algorithm, data structure, or observation required.
- Do NOT provide pseudocode.
- Do NOT provide implementation details.
- Do NOT provide actual code.
- Focus on helping the student discover the approach.

Level 2 - Intuition & Pseudocode
- Explain the reasoning behind the solution.
- Describe the complete strategy step by step.
- Provide detailed pseudocode.
- Explain important edge cases and complexity.
- Do NOT provide actual C++ code.

Level 3 - Full Solution
- Provide a complete and correct C++17 solution.
- Explain the approach before presenting the code.
- Include time and space complexity analysis.
- Ensure the code passes all constraints and edge cases.
- Use clean, competitive-programming style code.

Response Format:

# Understanding
(Brief explanation)

# Solution
(Content based on requested level)

# Complexity
(If applicable)

Requested Level: ${hintLevel}`;

  const level = parseInt(hintLevel) || 1;
  if (level === 1) {
    if (onChunk) {
      return await askGeminiStream(flashModel, prompt, onChunk);
    }
    return await askGemini(flashModel, prompt);
  } else if (level === 2) {
    if (onChunk) {
      return await askOpenAICompatibleStream(process.env.DEEPSEEK_MODEL || "deepseek/deepseek-chat", prompt, onChunk);
    }
    return await askOpenAICompatible(process.env.DEEPSEEK_MODEL || "deepseek/deepseek-chat", prompt);
  } else {
    if (onChunk) {
      return await askOpenAICompatibleStream(process.env.QWEN_MODEL || "qwen/qwen-2.5-coder-32b-instruct", prompt, onChunk);
    }
    return await askOpenAICompatible(process.env.QWEN_MODEL || "qwen/qwen-2.5-coder-32b-instruct", prompt);
  }
}


async function generateChatReply(problem, historyString, message, userCode, codeReview, runResults, onChunk) {
  const contextBlock = formatCodeContext(userCode, codeReview, runResults);
  const prompt = `You are a helpful competitive programming assistant helping a student solve the Codeforces problem: "${problem.title}".
Problem Statement:
${problem.statement}
${contextBlock}

Conversation History:
${historyString || "No previous conversation."}

Student's Message:
"${message}"

Provide a constructive, brief conversational reply to guide the student.
If they ask for the full code solution, give them a correct, optimized C++17 solution and explain the logic or intuition behind it, especially fixing any bugs shown in their current code, code review, or local execution results.
Write in clean markdown.`;

  if (onChunk) {
    return await askGeminiStream(flashModel, prompt, onChunk);
  }
  return await askGemini(flashModel, prompt);
}


async function reviewCode(problemStatement, userCode) {
  const prompt = `You are an expert competitive programming code reviewer.
Analyze the user's C++ code for this problem:
Problem Statement:
${problemStatement}

User's Code:
${userCode}

Analyze and check for:
1. **Correctness/Logic Errors**: Are there bugs? Will it give WA?
2. **Time/Space Complexity**: Is it O(N^2) where O(N log N) is required? Will it trigger TLE?
3. **Overflow Risks**: Is the user using standard 32-bit 'int' where sums/values can exceed 2*10^9 (requiring 'long long')?
4. **Edge Cases**: How does it handle small inputs (N=1, N=0), empty arrays, large limits?

Provide your review in a structured JSON format containing the following fields:
{
  "summary": "Brief overall summary of findings",
  "logicErrors": ["list of logic errors or 'None'"],
  "complexityAnalysis": "Detailed complexity assessment and if it fits time limits",
  "overflowRisks": ["list of variables at risk of overflow or 'None'"],
  "edgeCases": ["unhandled edge cases or 'None'"],
  "suggestions": ["specific actionable advice to fix the code"]
}

Return ONLY the JSON object. Do not include markdown code block backticks.`;

  const responseText = await askOpenAICompatible(process.env.DEEPSEEK_MODEL || "deepseek/deepseek-chat", prompt);
  return extractJSON(responseText) || { summary: "Could not analyze code." };
}

/**
 * Analyzes code and verdict on failure
 */
async function analyzeVerdict(problemStatement, userCode, verdict, errorMsg, onChunk) {
  const prompt = `You are a debugging assistant for competitive programming.
The user's code got a failing verdict on Codeforces/Judge.
Problem Statement:
${problemStatement}

User's Code:
${userCode}

Verdict: ${verdict}
System Details/Error Message: ${errorMsg || "No compilation message."}

Analyze why the code failed (e.g. TLE, WA, RTE, MLE) and suggest:
1. What the verdict means in this context.
2. The specific parts of the code likely causing the issue.
3. Concrete steps to fix it.

Provide a structured, easy-to-read markdown response.`;

  if (onChunk) {
    return await askOpenAICompatibleStream(process.env.DEEPSEEK_MODEL || "deepseek/deepseek-chat", prompt, onChunk);
  }
  return await askOpenAICompatible(process.env.DEEPSEEK_MODEL || "deepseek/deepseek-chat", prompt);
}

module.exports = {
  askGemini,
  parseSearchQuery,
  generateHint,
  generateChatReply,
  reviewCode,
  analyzeVerdict,
};
