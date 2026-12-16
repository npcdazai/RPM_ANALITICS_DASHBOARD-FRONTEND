import { PRESETS } from "@/features/rpm/filters";

/** The control strip: lender picker plus the date presets. */
export function RpmFilterBar({ range, setRange, lender, setLender, lenders = [] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={lender}
        onChange={(e) => setLender(e.target.value)}
        className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
      >
        <option value="">All lenders</option>
        {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
      </select>
      {PRESETS.map(([label, from, to]) => (
        <button
          key={label}
          onClick={() => setRange({ label, from, to })}
          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
            range.label === label
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
