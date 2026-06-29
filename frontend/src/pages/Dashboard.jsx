import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import ProblemViewer from "../components/ProblemViewer";
import CodeEditor from "../components/CodeEditor";
import AIChat from "../components/AIChat";
import { problemAPI, judgeAPI, aiAPI, submitAPI, authAPI } from "../services/api";

const CPP_TEMPLATE = `#include <bits/stdc++.h>
using namespace std;
#define ll long long
void solve() {
    // Write your solution here
    
}

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);
    ll t;cin>>t;
    while (t--) {
        solve();
    }
    return 0;
}`;

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [activeProblemId, setActiveProblemId] = useState("");
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState(CPP_TEMPLATE);


  const [chatMessages, setChatMessages] = useState([]);
  const [codeReview, setCodeReview] = useState(null);


  const [runResults, setRunResults] = useState(null);
  const [submissionStatus, setSubmissionStatus] = useState(null);
  const [verdictAnalysis, setVerdictAnalysis] = useState("");


  const [loadingProblem, setLoadingProblem] = useState(false);
  const [loadingHint, setLoadingHint] = useState(false);
  const [loadingReview, setLoadingReview] = useState(false);
  const [runningCode, setRunningCode] = useState(false);
  const [submittingCode, setSubmittingCode] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [analyzingVerdict, setAnalyzingVerdict] = useState(false);


  const [showVerdictCheck, setShowVerdictCheck] = useState(false);


  const [showAIChat, setShowAIChat] = useState(false);
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");
  const [headerSearchResults, setHeaderSearchResults] = useState([]);
  const [headerSearching, setHeaderSearching] = useState(false);

  const handleHeaderSearch = async (e) => {
    e.preventDefault();
    if (!headerSearchQuery.trim()) return;
    setHeaderSearching(true);
    try {
      const res = await problemAPI.search(headerSearchQuery);
      if (res.data.success) {
        setHeaderSearchResults(res.data.data);
      }
    } catch (err) {
      console.error("Header search error:", err);
    } finally {
      setHeaderSearching(false);
    }
  };


  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await authAPI.getMe();
        if (res.data.success) {
          setUser(res.data.user);
          localStorage.setItem("user", JSON.stringify(res.data.user));
        }
      } catch (err) {
        console.error("Auth sync error", err);

        const localUser = localStorage.getItem("user");
        if (localUser) setUser(JSON.parse(localUser));
      }
    };
    fetchUser();
  }, []);

  const handleSelectProblem = async (problemId) => {
    setActiveProblemId(problemId);
    setLoadingProblem(true);
    setRunResults(null);
    setSubmissionStatus(null);
    setVerdictAnalysis("");
    setCodeReview(null);
    try {
      const res = await problemAPI.getDetails(problemId);
      if (res.data.success) {
        setProblem(res.data.data);


        const chatRes = await aiAPI.getChatHistory(problemId);
        if (chatRes.data.success) {
          setChatMessages(chatRes.data.messages);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingProblem(false);
    }
  };

  const handleRunCode = async () => {
    if (!problem) return;
    setRunningCode(true);
    setRunResults(null);
    try {
      const res = await judgeAPI.run(problem.problemId, code);
      if (res.data.success) {
        setRunResults(res.data);
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to execute code on Judge0");
    } finally {
      setRunningCode(false);
    }
  };

  const handleSendMessage = async (text) => {
    if (!problem) return;
    setSendingMessage(true);

    setChatMessages((prev) => [
      ...prev,
      { role: "user", content: text },
      { role: "model", content: "" }
    ]);

    try {
      await aiAPI.sendMessageStream(
        problem.problemId,
        text,
        code,
        codeReview,
        runResults,
        (chunk) => {
          setChatMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].role === "model") {
              updated[lastIdx] = {
                ...updated[lastIdx],
                content: updated[lastIdx].content + chunk,
              };
            }
            return updated;
          });
        }
      );
    } catch (err) {
      console.error(err);
      alert("Failed to send message: " + err.message);
      setChatMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === "model" && !last.content) {
          updated.pop();
        }
        return updated;
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleGetHint = async (level) => {
    if (!problem) return;
    setLoadingHint(true);

    setChatMessages((prev) => [
      ...prev,
      { role: "user", content: `I'm stuck. Can I get a Level ${level} hint?` },
      { role: "model", content: "" }
    ]);

    try {
      await aiAPI.getHintStream(
        problem.problemId,
        code,
        level,
        codeReview,
        runResults,
        (chunk) => {
          setChatMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].role === "model") {
              updated[lastIdx] = {
                ...updated[lastIdx],
                content: updated[lastIdx].content + chunk,
              };
            }
            return updated;
          });
        }
      );
    } catch (err) {
      console.error(err);
      alert("Failed to generate hint: " + err.message);
      setChatMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === "model" && !last.content) {
          updated.pop();
        }
        return updated;
      });
    } finally {
      setLoadingHint(false);
    }
  };

  const handleTriggerReview = async () => {
    if (!problem) return;
    setLoadingReview(true);
    setCodeReview(null);
    try {
      const res = await aiAPI.reviewCode(problem.problemId, code);
      if (res.data.success) {
        setCodeReview(res.data.review);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to review code: " + (err.response?.data?.message || err.message));
    } finally {
      setLoadingReview(false);
    }
  };

  const handleSubmit = () => {
    if (!problem) return;
    navigator.clipboard.writeText(code)
      .then(() => {
        const match = problem.problemId.match(/^(\d+)([A-Z]\d*)$/);
        const contestId = match ? match[1] : "";
        const submitUrl = contestId
          ? `https://codeforces.com/contest/${contestId}/submit`
          : "https://codeforces.com/problemset/submit";
        window.open(submitUrl, "_blank");
        setSubmissionStatus("Code copied to clipboard! Opening Codeforces submit page in your default browser. Paste your code and submit. Once done, click 'Check Verdict' below.");
        setShowVerdictCheck(true);
      })
      .catch((err) => {
        console.error("Clipboard copy failed", err);
        alert("Failed to copy code to clipboard. Please copy it manually.");
      });
  };

  const handleCheckVerdict = async () => {
    if (!problem) return;
    setSubmittingCode(true);
    setSubmissionStatus("Checking Codeforces API for your latest submission...");
    setVerdictAnalysis("");

    try {
      const res = await submitAPI.submit(problem.problemId, code, "");
      if (res.data.success) {
        if (res.data.isTesting) {
          setSubmissionStatus(res.data.message);
        } else {
          const sub = res.data.submission;
          setSubmissionStatus(`Submission completed! Verdict: ${sub.verdict}`);
          setShowVerdictCheck(false);


          if (sub.verdict !== "OK") {
            triggerVerdictAnalysis(sub.verdict);
          }


          const userRes = await authAPI.getMe();
          if (userRes.data.success) {
            setUser(userRes.data.user);
            localStorage.setItem("user", JSON.stringify(userRes.data.user));
          }
        }
      }
    } catch (err) {
      console.error(err);
      setSubmissionStatus(err.response?.data?.message || "Failed to verify submission status");
    } finally {
      setSubmittingCode(false);
    }
  };

  const triggerVerdictAnalysis = async (verdict) => {
    setAnalyzingVerdict(true);
    setVerdictAnalysis("");
    try {
      await aiAPI.analyzeVerdictStream(
        problem.problemId,
        code,
        verdict,
        "",
        (chunk) => {
          setVerdictAnalysis((prev) => prev + chunk);
        }
      );
    } catch (err) {
      console.error(err);
      setVerdictAnalysis("Failed to analyze verdict: " + err.message);
    } finally {
      setAnalyzingVerdict(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans relative">
      {/* Sidebar Panel: Only show if NO active problem */}
      {!problem && (
        <Sidebar
          onSelectProblem={handleSelectProblem}
          activeProblemId={activeProblemId}
          user={user}
          onUpdateUser={setUser}
        />
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 p-4 space-y-4 overflow-y-auto">
        {problem ? (
          <div className="flex flex-col flex-1 min-h-0">
            {/* Navigation & Search Top Header */}
            <div className="flex justify-between items-center bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl mb-4 gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => {
                    setProblem(null);
                    setActiveProblemId("");
                    setShowAIChat(false);
                  }}
                  className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3.5 py-2 rounded-lg font-bold transition-all text-slate-300 flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  ← Back to Search
                </button>
                <div>
                  <h1 className="text-sm font-bold text-slate-100 m-0 flex items-center gap-2">
                    <span className="text-blue-400 font-mono">{problem.problemId}</span>
                    <span>{problem.title}</span>
                  </h1>
                </div>
              </div>

              {/* Header Actions: Search bar & AI Chat Toggle */}
              <div className="flex items-center gap-4">
                {/* Search Further Questions Input */}
                <div className="relative w-72">
                  <form onSubmit={handleHeaderSearch} className="flex gap-2">
                    <input
                      className="bg-slate-950 border border-slate-800 text-xs px-3 py-2 rounded-lg flex-1 focus:outline-none focus:border-blue-500 transition-colors placeholder-slate-500 text-slate-200"
                      value={headerSearchQuery}
                      onChange={(e) => {
                        setHeaderSearchQuery(e.target.value);
                        if (!e.target.value) setHeaderSearchResults([]);
                      }}
                      placeholder="Search further questions..."
                    />
                    <button
                      type="submit"
                      disabled={headerSearching}
                      className="bg-blue-600 hover:bg-blue-500 text-xs px-4 py-2 rounded-lg font-bold transition-colors disabled:bg-blue-800 cursor-pointer"
                    >
                      {headerSearching ? "..." : "Search"}
                    </button>
                  </form>

                  {/* Dropdown of Search Results */}
                  {headerSearchResults.length > 0 && (
                    <div className="absolute right-0 top-11 w-full bg-slate-900 border border-slate-850 rounded-xl shadow-2xl z-50 max-h-60 overflow-y-auto p-1.5 space-y-1">
                      {headerSearchResults.map((prob) => (
                        <button
                          key={prob.problemId}
                          onClick={() => {
                            handleSelectProblem(prob.problemId);
                            setHeaderSearchResults([]);
                            setHeaderSearchQuery("");
                          }}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-lg transition-colors border border-transparent hover:border-slate-700 flex justify-between items-center cursor-pointer"
                        >
                          <span className="text-xs text-slate-200 font-medium truncate flex-1 pr-2">
                            {prob.problemId}. {prob.title}
                          </span>
                          {prob.rating && (
                            <span className="text-[9px] bg-slate-950 px-1.5 py-0.5 rounded text-amber-500 font-mono">
                              {prob.rating}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* AI Coach Toggle Button */}
                <button
                  onClick={() => setShowAIChat(!showAIChat)}
                  className={`text-xs px-3.5 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer border ${showAIChat
                      ? "bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-750 text-slate-300"
                    }`}
                >
                  {showAIChat ? "💬 Hide AI Coach" : "💬 Show AI Coach"}
                </button>
              </div>
            </div>

            {/* Split Screen Layout for Statement & Editor */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
              {/* Left panel: Problem description */}
              <div className="h-[75vh] lg:h-auto min-h-0">
                <ProblemViewer problem={problem} loading={loadingProblem} />
              </div>

              {/* Right panel: Editor */}
              <div className="flex flex-col h-[75vh] lg:h-auto min-h-0 space-y-3">
                <div className="flex-1 min-h-0">
                  <CodeEditor code={code} setCode={setCode} />
                </div>

                {/* Execution Buttons */}
                <div className="flex gap-3 bg-slate-900/30 border border-slate-800/80 p-3 rounded-xl justify-between items-center">
                  <div className="flex gap-2">
                    <button
                      onClick={handleRunCode}
                      disabled={runningCode}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-850 text-xs px-4 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                    >
                      {runningCode ? "Running..." : "▶ Run Code"}
                    </button>
                    <button
                      onClick={handleSubmit}
                      className="bg-indigo-600 hover:bg-indigo-500 text-xs px-4 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer text-white"
                    >
                      📤 Submit Code
                    </button>
                    {showVerdictCheck && (
                      <button
                        onClick={handleCheckVerdict}
                        disabled={submittingCode}
                        className="bg-amber-600 hover:bg-amber-500 disabled:bg-amber-800 text-xs px-4 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer text-white animate-pulse"
                      >
                        {submittingCode ? "Checking..." : "🔍 Check Verdict"}
                      </button>
                    )}
                  </div>

                  <span className="text-[10px] text-slate-500">
                    Compiled locally via local C++ compiler
                  </span>
                </div>
              </div>
            </div>

            {/* Terminal Logs (if present) */}
            {(runResults || submissionStatus || verdictAnalysis) && (
              <div className="mt-4 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs">
                <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                  <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Terminal Logs</span>
                  <button
                    onClick={() => {
                      setRunResults(null);
                      setSubmissionStatus(null);
                      setVerdictAnalysis("");
                    }}
                    className="text-[10px] text-slate-500 hover:text-slate-300 cursor-pointer"
                  >
                    Clear Logs
                  </button>
                </div>

                {/* Run results */}
                {runResults && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-300 text-[11px]">Run Output:</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${runResults.allPassed
                            ? "bg-green-950/40 text-green-400 border border-green-800/30"
                            : "bg-red-950/40 text-red-400 border border-red-800/30"
                          }`}
                      >
                        {runResults.allPassed ? "ALL TESTS PASSED" : "FAILED SAMPLE TESTS"}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {runResults.results.map((r) => (
                        <div
                          key={r.testIndex}
                          className={`p-2.5 rounded-lg border text-[11px] ${r.passed
                              ? "bg-green-950/10 border-green-900/30 text-green-300/80"
                              : "bg-red-950/10 border-red-900/30 text-red-300/80"
                            }`}
                        >
                          <div className="font-bold flex justify-between">
                            <span>Test Case #{r.testIndex}</span>
                            <span>{r.passed ? "✓ Passed" : `✗ Fail (${r.status})`}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-1.5 font-mono text-[10px]">
                            <div>
                              <span className="text-slate-500 block text-[9px] uppercase font-bold">Input</span>
                              <pre className="bg-slate-950 p-1.5 rounded border border-slate-900 mt-1 whitespace-pre">{r.input}</pre>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[9px] uppercase font-bold">Expected Output</span>
                              <pre className="bg-slate-950 p-1.5 rounded border border-slate-900 mt-1 whitespace-pre">{r.expectedOutput}</pre>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[9px] uppercase font-bold">Actual Output</span>
                              <pre className="bg-slate-950 p-1.5 rounded border border-slate-900 mt-1 whitespace-pre">{r.actualOutput || r.stderr || r.compile_output || "[Empty]"}</pre>
                            </div>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-1">
                            Time: {r.time ? `${r.time.toFixed(1)}ms` : "0ms"}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Submission Status */}
                {submissionStatus && (
                  <div className="p-3 bg-slate-900/40 rounded-lg border border-slate-800 text-slate-300">
                    <span className="text-[10px] text-slate-500 font-bold block mb-1 uppercase tracking-wider">
                      Codeforces Submission Status
                    </span>
                    <p className="text-[11px] font-sans text-indigo-400 font-semibold">{submissionStatus}</p>
                  </div>
                )}

                {/* AI Verdict Debugger analysis */}
                {analyzingVerdict && (
                  <div className="text-[10px] text-indigo-400 animate-pulse font-sans">
                    Verdict analysis triggered. AI Agent is reviewing your code for errors...
                  </div>
                )}
                {verdictAnalysis && (
                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 space-y-2">
                    <span className="text-[10px] text-amber-500 font-bold block uppercase tracking-wider font-sans">
                      💡 AI Verdict Debugger Analysis
                    </span>
                    <p className="whitespace-pre-wrap font-sans text-[11px] text-slate-400 leading-relaxed">
                      {verdictAnalysis}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Welcome View */
          <div className="flex flex-col justify-center items-center flex-1 text-center py-20 px-4 animate-fade-in">
            <div className="max-w-2xl space-y-6">
              <div className="inline-flex p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl text-blue-400 animate-bounce">
                🚀
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
                Competitive Programming AI Assistant
              </h1>
              <p className="text-slate-400 text-sm leading-relaxed max-w-lg mx-auto font-medium">
                Search for Codeforces problems in the sidebar on the left, load statements automatically, compile C++ solutions locally, and receive instant progressive coaching hints!
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 text-left">
                <div className="bg-slate-900/40 border border-slate-800/80 p-4 rounded-xl space-y-2">
                  <h3 className="text-xs font-bold text-slate-200">🔍 Real-time Search</h3>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    Search over 11,000+ problems indexed directly from Codeforces API.
                  </p>
                </div>
                <div className="bg-slate-900/40 border border-slate-800/80 p-4 rounded-xl space-y-2">
                  <h3 className="text-xs font-bold text-slate-200">⚡ Local Code Runner</h3>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    Compile and execute solutions instantly against sample cases on your machine.
                  </p>
                </div>
                <div className="bg-slate-900/40 border border-slate-800/80 p-4 rounded-xl space-y-2">
                  <h3 className="text-xs font-bold text-slate-200">🤖 AI Coach & Debugger</h3>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    Get progressive hints, code reviews, and automated submission debugging.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right panel: AI Assistant Panels (Only render when problem is open and toggled ON) */}
      {problem && showAIChat && (
        <div className="w-80 p-4 border-l border-slate-800/85 h-full flex flex-col bg-slate-950/60 backdrop-blur">
          <AIChat
            chatMessages={chatMessages}
            onSendMessage={handleSendMessage}
            onGetHint={handleGetHint}
            codeReview={codeReview}
            onTriggerReview={handleTriggerReview}
            sendingMessage={sendingMessage}
            loadingHint={loadingHint}
            loadingReview={loadingReview}
          />
        </div>
      )}

    </div>
  );
}
