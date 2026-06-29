import Editor from "@monaco-editor/react";

export default function CodeEditor({ code, setCode, theme = "vs-dark" }) {
  const options = {
    minimap: { enabled: false },
    fontSize: 13,
    fontFamily: "'Fira Code', Consolas, Monaco, monospace",
    lineHeight: 20,
    scrollBeyondLastLine: false,
    automaticLayout: true,
    tabSize: 4,
    insertSpaces: true,
    formatOnPaste: true,
    formatOnType: true,
    cursorBlinking: "smooth",
    smoothScrolling: true,
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
      {/* Editor Header */}
      <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex justify-between items-center text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
          <span className="font-semibold text-slate-300">solution.cpp</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Language: <strong className="text-blue-400">GNU G++20 11.2.0</strong></span>
        </div>
      </div>

      {/* Monaco Editor Container */}
      <div className="flex-1 w-full relative">
        <Editor
          height="100%"
          language="cpp"
          value={code}
          onChange={(value) => setCode(value || "")}
          theme={theme}
          options={options}
        />
      </div>
    </div>
  );
}
