import { useState } from "react";
import katex from "katex";

const renderKatexString = (math, displayMode, key) => {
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

const renderMathAndText = (text) => {
  if (!text) return "";
  
  const regex = /(\$\$\$[\s\S]*?\$\$\$|\$\$[\s\S]*?\n*?\$\$|\$[^\$\n]+?\$|\\\(.*?\\\)|\\\[.*?\\\])/g;
  const parts = text.split(regex);
  
  return parts.map((part, index) => {
    if (!part) return null;
    
    if (part.startsWith("$$$") && part.endsWith("$$$")) {
      const math = part.slice(3, -3);
      return renderKatexString(math, false, index);
    }
    
    if (part.startsWith("$$") && part.endsWith("$$")) {
      const math = part.slice(2, -2);
      return renderKatexString(math, true, index);
    }
    
    if (part.startsWith("$") && part.endsWith("$")) {
      const math = part.slice(1, -1);
      if (isLikelyMath(math)) {
        return renderKatexString(math, false, index);
      } else {
        return part;
      }
    }
    
    if (part.startsWith("\\(") && part.endsWith("\\)")) {
      const math = part.slice(2, -2);
      return renderKatexString(math, false, index);
    }
    
    if (part.startsWith("\\[") && part.endsWith("\\]")) {
      const math = part.slice(2, -2);
      return renderKatexString(math, true, index);
    }
    
    return part;
  });
};

export default function ProblemViewer({ problem, loading }) {
  const [copiedIndex, setCopiedIndex] = useState(null);

  const handleCopy = (text, index) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-full bg-slate-950/40 rounded-xl border border-slate-800 p-8">
        <span className="w-8 h-8 border-2 border-blue-600/30 border-t-blue-500 rounded-full animate-spin"></span>
        <p className="text-xs text-slate-500 mt-3">Loading problem details...</p>
      </div>
    );
  }

  if (!problem || !problem.statement) {
    return (
      <div className="flex flex-col justify-center items-center h-full bg-slate-950/40 rounded-xl border border-slate-800 p-8 text-center">
        <span className="text-4xl">🔍</span>
        <h3 className="font-bold text-slate-300 mt-4 text-sm">No Problem Selected</h3>
        <p className="text-xs text-slate-500 max-w-xs mt-2">
          Search for a Codeforces problem in the sidebar and select one to view its statement.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-950/40 rounded-xl border border-slate-800 text-slate-200 overflow-hidden font-sans">
      {/* Problem Header */}
      <div className="p-5 border-b border-slate-800 bg-slate-900/20">
        <div className="flex justify-between items-start">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-blue-400">
              Codeforces {problem.problemId}
            </span>
            <h2 className="text-lg font-bold text-slate-100 mt-1">{problem.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            {problem.rating && (
              <span className="text-xs font-semibold font-mono bg-amber-500/10 border border-amber-500/20 text-amber-500 px-2 py-0.5 rounded">
                Rating: {problem.rating}
              </span>
            )}
            <a
              href={problem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-2.5 py-1 rounded transition-colors"
            >
              Open CF ↗
            </a>
          </div>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {problem.tags?.map((tag) => (
            <span
              key={tag}
              className="text-[9px] bg-slate-900 text-slate-400 border border-slate-800 px-2 py-0.5 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Problem Statement Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs leading-relaxed text-slate-300">
        {/* Description */}
        <div>
          <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2">Statement</h3>
          <p className="whitespace-pre-wrap">{renderMathAndText(problem.statement)}</p>
        </div>

        {/* Input Format */}
        {problem.inputSpecification && (
          <div>
            <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2">Input Specification</h3>
            <p className="whitespace-pre-wrap">{renderMathAndText(problem.inputSpecification)}</p>
          </div>
        )}

        {/* Output Format */}
        {problem.outputSpecification && (
          <div>
            <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2">Output Specification</h3>
            <p className="whitespace-pre-wrap">{renderMathAndText(problem.outputSpecification)}</p>
          </div>
        )}

        {/* Sample Tests */}
        {problem.sampleTests && problem.sampleTests.length > 0 && (
          <div>
            <h3 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-3">Sample Test Cases</h3>
            <div className="space-y-4">
              {problem.sampleTests.map((test, index) => (
                <div key={index} className="grid grid-cols-2 gap-4">
                  {/* Sample Input */}
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 relative flex flex-col">
                    <div className="flex justify-between items-center mb-1.5 border-b border-slate-900 pb-1.5">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Input</span>
                      <button
                        onClick={() => handleCopy(test.input, index)}
                        className="text-[10px] text-blue-400 hover:text-blue-300 font-semibold"
                      >
                        {copiedIndex === index ? "Copied!" : "Copy"}
                      </button>
                    </div>
                    <pre className="font-mono text-[11px] text-amber-500/80 whitespace-pre-wrap select-all overflow-x-auto">
                      {test.input}
                    </pre>
                  </div>

                  {/* Sample Output */}
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 relative flex flex-col">
                    <div className="flex justify-between items-center mb-1.5 border-b border-slate-900 pb-1.5">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Output</span>
                    </div>
                    <pre className="font-mono text-[11px] text-green-400/80 whitespace-pre-wrap select-all overflow-x-auto">
                      {test.output}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
