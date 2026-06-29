import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api"),
});


API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = token;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const authAPI = {
  login: (credentials) => API.post("/auth/login", credentials),
  register: (userData) => API.post("/auth/register", userData),
  getMe: () => API.get("/auth/me"),
  updateProfile: (profileData) => API.put("/auth/profile", profileData),
};

export const problemAPI = {
  search: (q) => API.get("/problems/search", { params: { q } }),
  getDetails: (problemId) => API.get(`/problems/details/${problemId}`),
  getRecommendations: () => API.get("/problems/recommendations"),
  getLearningPlan: () => API.get("/problems/learning-plan"),
};

const getFullURL = (path) => {
  const base = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
  return `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
};

async function streamFetch(url, body, onChunk) {
  const token = localStorage.getItem("token");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": token || "",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorMsg = "Request failed";
    try {
      const errorJson = JSON.parse(errorText);
      errorMsg = errorJson.message || errorMsg;
    } catch (e) {}
    throw new Error(errorMsg);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf("\n");
    while (boundary !== -1) {
      const line = buffer.substring(0, boundary).trim();
      buffer = buffer.substring(boundary + 1);
      boundary = buffer.indexOf("\n");

      if (line.startsWith("data:")) {
        const dataStr = line.substring(5).trim();
        if (dataStr === "[DONE]") {
          break;
        }
        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.chunk !== undefined) {
            onChunk(parsed.chunk);
          }
        } catch (e) {
          // ignore or handle syntax error
        }
      }
    }
  }
}

export const aiAPI = {
  getHint: (problemId, code, hintLevel, codeReview, runResults) => API.post("/ai/hint", { problemId, code, hintLevel, codeReview, runResults }),
  getHintStream: (problemId, code, hintLevel, codeReview, runResults, onChunk) =>
    streamFetch(getFullURL("/ai/hint"), { problemId, code, hintLevel, codeReview, runResults }, onChunk),
  reviewCode: (problemId, code) => API.post("/ai/review", { problemId, code }),
  analyzeVerdict: (problemId, code, verdict, errorMessage) =>
    API.post("/ai/verdict-analysis", { problemId, code, verdict, errorMessage }),
  analyzeVerdictStream: (problemId, code, verdict, errorMessage, onChunk) =>
    streamFetch(getFullURL("/ai/verdict-analysis"), { problemId, code, verdict, errorMessage }, onChunk),
  getChatHistory: (problemId) => API.get(`/ai/chat/${problemId}`),
  sendMessage: (problemId, message, code, codeReview, runResults) => API.post("/ai/chat", { problemId, message, code, codeReview, runResults }),
  sendMessageStream: (problemId, message, code, codeReview, runResults, onChunk) =>
    streamFetch(getFullURL("/ai/chat"), { problemId, message, code, codeReview, runResults }, onChunk),
};

export const judgeAPI = {
  run: (problemId, code) => API.post("/judge/run", { problemId, code }),
};

export const submitAPI = {
  submit: (problemId, code, cfPassword, languageId = "80") =>
    API.post("/submit/submit", { problemId, code, cfPassword, languageId }),
  getHistory: () => API.get("/submit/history"),
};

export default API;
