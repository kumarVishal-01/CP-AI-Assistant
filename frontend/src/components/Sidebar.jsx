import { useState } from "react";
import { problemAPI, authAPI } from "../services/api";

export default function Sidebar({ onSelectProblem, activeProblemId, user, onUpdateUser }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [problems, setProblems] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [cfHandle, setCfHandle] = useState(user?.cfHandle || "");
  const [savingSettings, setSavingSettings] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await problemAPI.search(searchQuery);
      if (res.data.success) {
        setProblems(res.data.data);
      }
    } catch (err) {
      console.error("Search error:", err);
    } finally {
      setSearching(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await authAPI.updateProfile({ cfHandle });
      if (res.data.success) {
        onUpdateUser(res.data.user);
        localStorage.setItem("user", JSON.stringify(res.data.user));
        setShowSettings(false);
      }
    } catch (err) {
      console.error("Failed to save settings:", err);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.reload();
  };

  return (
    <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col h-full text-slate-200">
      {/* Profile Header */}
      <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/40">
        <div>
          <h2 className="font-bold text-sm text-slate-300">@{user?.username}</h2>
          <p className="text-[11px] text-slate-500">
            CF: <span className="text-blue-400 font-semibold">{user?.cfHandle || "Not set"}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowSettings(true)}
            title="Settings"
            className="p-1.5 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-200 transition-colors"
          >
            ⚙️
          </button>
          <button
            onClick={handleLogout}
            title="Logout"
            className="p-1.5 hover:bg-slate-800 rounded text-red-400 hover:text-red-300 transition-colors"
          >
            🚪
          </button>
        </div>
      </div>

      {/* Search Section */}
      <div className="p-4 border-b border-slate-800">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            className="bg-slate-950 border border-slate-800 text-xs px-3 py-2 rounded-lg flex-1 focus:outline-none focus:border-blue-500 transition-colors placeholder-slate-600 text-slate-200"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder='e.g., "DSU problems rated 1500"'
          />
          <button
            type="submit"
            disabled={searching}
            className="bg-blue-600 hover:bg-blue-500 text-xs px-3 py-2 rounded-lg font-semibold transition-colors disabled:bg-blue-800"
          >
            {searching ? "..." : "Search"}
          </button>
        </form>
      </div>

      {/* Problems List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold px-2 py-1">
          {problems.length > 0 ? "Search Results" : "Search to load problems"}
        </p>

        {problems.map((prob) => {
          const isSelected = prob.problemId === activeProblemId;
          const isSolved = user?.solvedProblems?.includes(prob.problemId);

          return (
            <button
              key={prob.problemId}
              onClick={() => onSelectProblem(prob.problemId)}
              className={`w-full text-left p-3 rounded-lg transition-all border flex flex-col gap-1 ${
                isSelected
                  ? "bg-slate-800 border-blue-500/50 shadow-lg"
                  : "bg-slate-900/30 border-transparent hover:bg-slate-800/40 hover:border-slate-800"
              }`}
            >
              <div className="flex justify-between items-start w-full">
                <span className="font-semibold text-xs text-slate-200 line-clamp-1 flex-1">
                  {prob.problemId}. {prob.title}
                </span>
                {prob.rating && (
                  <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded font-mono text-amber-500">
                    {prob.rating}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1 mt-1">
                {prob.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="text-[9px] bg-slate-950 text-slate-500 px-1.5 py-0.5 rounded"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {isSolved && (
                <span className="text-[9px] text-green-400 font-semibold mt-1 flex items-center gap-1">
                  ✓ Solved
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-bold text-slate-200 mb-4">Codeforces Account Settings</h3>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5 uppercase font-semibold">
                  Codeforces Handle
                </label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  placeholder="tourist"
                  value={cfHandle}
                  onChange={(e) => setCfHandle(e.target.value)}
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Configure your Codeforces handle to fetch and verify your submissions automatically.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-xs px-4 py-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="bg-blue-600 hover:bg-blue-500 text-xs px-4 py-2 rounded-lg font-semibold"
                >
                  {savingSettings ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
