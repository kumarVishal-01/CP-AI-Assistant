export default function SearchBar({ search, setSearch, onSearch }) {
  return (
    <div className="flex gap-2">
      <input
        className="border p-2 flex-1 rounded"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search Codeforces Problems..."
      />

      <button
        onClick={onSearch}
        className="bg-blue-600 text-white px-4 rounded"
      >
        Search
      </button>
    </div>
  );
}
