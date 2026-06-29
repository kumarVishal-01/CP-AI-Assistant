import { useState, useRef, useEffect } from "react";
import katex from "katex";

const renderKatex = (math, displayMode, key) => {
  try {
    const html = katex.renderToString(math, {
      displayMode,
      throwOnError: false,
    });
    return (
      <span
        key={key}
        dangerouslySetInnerHTML={{ __html: html }}
        className={displayMode ? "block my-2 text-center overflow-x-auto" : "inline-block px-0.5"}
      />
    );
  } catch (err) {
    console.error("KaTeX error:", err);
    return <span key={key} className="text-red-400 font-mono">{math}</span>;
  }
};

const isLikelyMath = (str) => {
  if (!str) return false;
  if (!str.includes(" ")) return true;
  if (/[_^\+\-\*\/\\=<>\(\)\[\]\{\}]/.test(str)) return true;
  const commonWords = /\b(and|or|is|the|a|for|with|to|costs|price|each|buy|sell|has|have|had|was|were|are)\b/i;
  if (commonWords.test(str)) return false;
  return true;
};

const parseMessage = (text) => {
  if (!text) return [];

  const regex = /(```[a-z]*\n[\s\S]*?\n```|\$\$\$[\s\S]*?\$\$\$|\$\$[\s\S]*?\n*?\$\$|\$[^\$\n]+?\$|\\\(.*?\\\)|\\\[.*?\\\]|`[^`]+?`|\*\*[^\*]+?\*\*)/g;
  const parts = text.split(regex);
  
  return parts.map((part, index) => {
    if (!part) return null;
    
    if (part.startsWith("```")) {
      const match = part.match(/```([a-z]*)\n([\s\S]*?)\n```/);
      const code = match ? match[2] : part.slice(3, -3);
      return (
        <pre key={index} className="bg-slate-950 border border-slate-800 rounded-lg p-3 my-2 font-mono text-[11px] overflow-x-auto text-slate-300">
          <code className="block whitespace-pre">{code}</code>
        </pre>
      );
    }
    
    if (part.startsWith("$$$") && part.endsWith("$$$")) {
      const math = part.slice(3, -3);
      return renderKatex(math, true, index);
    }
    
    if (part.startsWith("$$") && part.endsWith("$$")) {
      const math = part.slice(2, -2);
      return renderKatex(math, true, index);
    }
    
    if (part.startsWith("$") && part.endsWith("$")) {
      const math = part.slice(1, -1);
      if (isLikelyMath(math)) {
        return renderKatex(math, false, index);
      } else {
        const subParts = part.split("\n");
        return subParts.map((sub, sIdx) => (
          <span key={`${index}-${sIdx}`}>
            {sub}
            {sIdx < subParts.length - 1 && <br />}
          </span>
        ));
      }
    }
    
    if (part.startsWith("\\(") && part.endsWith("\\)")) {
      const math = part.slice(2, -2);
      return renderKatex(math, false, index);
    }
    
    if (part.startsWith("\\[") && part.endsWith("\\]")) {
      const math = part.slice(2, -2);
      return renderKatex(math, true, index);
    }
    
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = part.slice(1, -1);
      return (
        <code key={index} className="bg-slate-950 text-amber-500 font-mono px-1.5 py-0.5 rounded border border-slate-805 text-[11px]">
          {code}
        </code>
      );
    }
    
    if (part.startsWith("**") && part.endsWith("**")) {
      const boldText = part.slice(2, -2);
      return <strong key={index} className="font-bold text-slate-100">{boldText}</strong>;
    }
    
    const subParts = part.split("\n");
    return subParts.map((sub, sIdx) => (
      <span key={`${index}-${sIdx}`}>
        {sub}
        {sIdx < subParts.length - 1 && <br />}
      </span>
    ));
  });
};

export default function AIChat({
  chatMessages,
  onSendMessage,
  onGetHint,
  codeReview,
  onTriggerReview,
  sendingMessage,
  loadingHint,
  loadingReview,
}) {
  const [activeTab, setActiveTab] = useState("coach"); // coach, review
  const [inputMessage, setInputMessage] = useState("");
  const messagesEndRef = useRef(null);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;
    onSendMessage(inputMessage);
    setInputMessage("");
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  return (
    <div className="flex flex-col h-full bg-slate-950/40 rounded-xl border border-slate-800 text-slate-200 overflow-hidden font-sans">
      {/* Tabs */}
      <div className="flex border-b border-slate-800 bg-slate-900/20 text-xs">
        <button
          onClick={() => setActiveTab("coach")}
          className={`flex-1 py-3 text-center font-bold border-b-2 transition-colors ${activeTab === "coach"
              ? "border-blue-500 text-blue-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
        >
          💬 AI Coach
        </button>
        <button
          onClick={() => setActiveTab("review")}
          className={`flex-1 py-3 text-center font-bold border-b-2 transition-colors ${activeTab === "review"
              ? "border-blue-500 text-blue-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
        >
          🔍 Code Review
        </button>
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {activeTab === "coach" ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Progressive Hints Header */}
            <div className="p-3 border-b border-slate-800/60 bg-slate-950/20">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-2">
                Need a hint? (Progressive Coaching)
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => onGetHint(1)}
                  disabled={loadingHint}
                  className="bg-slate-900 border border-slate-800 hover:bg-slate-800 text-[10px] py-1.5 rounded transition-all font-semibold active:scale-95 disabled:opacity-55"
                >
                  Level 1:Concept & Idea
                </button>
                <button
                  onClick={() => onGetHint(2)}
                  disabled={loadingHint}
                  className="bg-slate-900 border border-slate-800 hover:bg-slate-800 text-[10px] py-1.5 rounded transition-all font-semibold active:scale-95 disabled:opacity-55"
                >
                  Level 2: Intuition & Pseudocode
                </button>
                <button
                  onClick={() => onGetHint(3)}
                  disabled={loadingHint}
                  className="bg-slate-900 border border-slate-800 hover:bg-slate-800 text-[10px] py-1.5 rounded transition-all font-semibold active:scale-95 disabled:opacity-55"
                >
                  Level 3: Full Solution
                </button>
              </div>
              {loadingHint && (
                <div className="text-[10px] text-blue-400 mt-2 text-center animate-pulse">
                  AI Coach is writing your hint...
                </div>
              )}
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
              {chatMessages.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs">
                  Ask me anything about the problem. <br /> I will coach you without writing the full solution.
                </div>
              ) : (
                chatMessages.map((msg, index) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={index}
                      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${isUser
                            ? "bg-blue-600 text-white"
                            : "bg-slate-900 text-slate-300 border border-slate-800"
                          }`}
                      >
                        <div className="font-sans space-y-1.5 break-words">
                          {parseMessage(msg.content)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Input */}
            <form onSubmit={handleSend} className="p-3 border-t border-slate-800 bg-slate-950/20 flex gap-2">
              <input
                type="text"
                disabled={sendingMessage}
                className="bg-slate-950 border border-slate-800 text-xs px-3 py-2 rounded-lg flex-1 focus:outline-none focus:border-blue-500 text-slate-200"
                placeholder="Ask your AI coach a question..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
              />
              <button
                type="submit"
                disabled={sendingMessage || !inputMessage.trim()}
                className="bg-blue-600 hover:bg-blue-500 text-xs px-4 py-2 rounded-lg font-semibold transition-colors disabled:bg-blue-800"
              >
                Send
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            <div className="flex justify-between items-center bg-slate-900/40 p-3 rounded-lg border border-slate-800/60 mb-2">
              <div>
                <h4 className="font-bold text-slate-300">Run AI Code Review</h4>
                <p className="text-[10px] text-slate-500">Analyze bugs, complexity, and overflow risks.</p>
              </div>
              <button
                onClick={onTriggerReview}
                disabled={loadingReview}
                className="bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 text-[10px] px-3 py-1.5 rounded font-semibold transition-colors"
              >
                {loadingReview ? "Reviewing..." : "Review Code"}
              </button>
            </div>

            {loadingReview && (
              <div className="text-center py-12 flex flex-col justify-center items-center gap-2">
                <span className="w-6 h-6 border-2 border-blue-600/30 border-t-blue-500 rounded-full animate-spin"></span>
                <span className="text-[10px] text-slate-500">Evaluating C++ logic & complexity...</span>
              </div>
            )}

            {!loadingReview && codeReview && (
              <div className="space-y-4">
                {/* Summary */}
                <div className="bg-slate-900/20 border border-slate-800 rounded-lg p-3">
                  <h4 className="font-bold text-slate-300 mb-1">Summary</h4>
                  <p className="text-slate-400 text-[11px]">{codeReview.summary}</p>
                </div>

                {/* Complexity */}
                <div className="bg-slate-900/20 border border-slate-800 rounded-lg p-3">
                  <h4 className="font-bold text-slate-300 mb-1">Complexity Analysis</h4>
                  <p className="text-slate-400 text-[11px]">{codeReview.complexityAnalysis}</p>
                </div>

                {/* Logic Errors */}
                <div className="bg-slate-900/20 border border-slate-800 rounded-lg p-3">
                  <h4 className="font-bold text-slate-300 mb-1">Logic Errors</h4>
                  <ul className="list-disc list-inside text-slate-400 text-[11px] space-y-1">
                    {Array.isArray(codeReview.logicErrors) ? (
                      codeReview.logicErrors.map((err, idx) => <li key={idx}>{err}</li>)
                    ) : (
                      <li>{codeReview.logicErrors}</li>
                    )}
                  </ul>
                </div>

                {/* Overflow Risks */}
                <div className="bg-slate-900/20 border border-slate-800 rounded-lg p-3">
                  <h4 className="font-bold text-slate-300 mb-1">Overflow Risks</h4>
                  <ul className="list-disc list-inside text-slate-400 text-[11px] space-y-1">
                    {Array.isArray(codeReview.overflowRisks) ? (
                      codeReview.overflowRisks.map((risk, idx) => <li key={idx}>{risk}</li>)
                    ) : (
                      <li>{codeReview.overflowRisks}</li>
                    )}
                  </ul>
                </div>

                {/* Edge Cases */}
                <div className="bg-slate-900/20 border border-slate-800 rounded-lg p-3">
                  <h4 className="font-bold text-slate-300 mb-1">Edge Cases</h4>
                  <ul className="list-disc list-inside text-slate-400 text-[11px] space-y-1">
                    {Array.isArray(codeReview.edgeCases) ? (
                      codeReview.edgeCases.map((ec, idx) => <li key={idx}>{ec}</li>)
                    ) : (
                      <li>{codeReview.edgeCases}</li>
                    )}
                  </ul>
                </div>

                {/* Suggestions */}
                <div className="bg-slate-900/20 border border-slate-800 rounded-lg p-3">
                  <h4 className="font-bold text-blue-400 mb-1">Suggestions for Fixes</h4>
                  <ul className="list-disc list-inside text-slate-400 text-[11px] space-y-1">
                    {Array.isArray(codeReview.suggestions) ? (
                      codeReview.suggestions.map((sug, idx) => <li key={idx}>{sug}</li>)
                    ) : (
                      <li>{codeReview.suggestions}</li>
                    )}
                  </ul>
                </div>
              </div>
            )}

            {!loadingReview && !codeReview && (
              <div className="text-center py-12 text-slate-500">
                Submit code for review to analyze logic, O-complexity, and potential overflows.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
