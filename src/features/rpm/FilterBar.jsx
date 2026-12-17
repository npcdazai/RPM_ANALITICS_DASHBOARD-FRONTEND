import { CUSTOM, PRESETS, today } from "@/features/rpm/filters";

/* The control strip every RapidMoney page shares: lender, then the period.
   Presets mirror QuickMoney's, so the same question asked on either dashboard
   covers the same days. */
export function RpmFilterBar({ range, setRange, selectPreset, setCustomRange,
                               lender, setLender, lenders = [] }) {
  // Older callers passed only setRange. Keep them working rather than making
  // every page change at once.
  const pick = selectPreset || ((label) => {
    const hit = PRESETS.find((p) => p[0] === label);
    const r = hit && hit[1] ? hit[1]() : null;
    setRange(r ? { label, ...r } : { ...range, label: CUSTOM });
  });
  const setCustom = setCustomRange
    || ((from, to) => setRange({ label: CUSTOM, from: from || null, to: to || null }));

  const isCustom = range.label === CUSTOM;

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

      {PRESETS.map(([label]) => (
        <button
          key={label}
          type="button"
          onClick={() => pick(label)}
          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
            range.label === label
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {label}
        </button>
      ))}

      {/* Only shown once Custom is chosen: two inputs is a lot of chrome to
          carry on every page for a control most visits never touch. */}
      {isCustom && (
        <span className="inline-flex items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            value={range.from || ""}
            max={range.to || today()}
            onChange={(e) => setCustom(e.target.value, range.to)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <span className="text-xs text-gray-400">to</span>
          <input
            type="date"
            aria-label="To date"
            value={range.to || ""}
            min={range.from || undefined}
            max={today()}
            onChange={(e) => setCustom(range.from, e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </span>
      )}
    </div>
  );
}
