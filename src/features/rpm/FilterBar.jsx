import { Calendar, RotateCcw } from "lucide-react";
import { CUSTOM, PRESETS, today } from "@/features/rpm/filters";

/* The control strip every RapidMoney page shares.
 *
 * From and To stay on screen rather than hiding behind a "Custom" button:
 * the dates are the filter, and a page that will not tell you which days it
 * is showing until you click something is a page you cannot trust at a
 * glance. Picking a preset fills them in; typing in them switches the label
 * to Custom, so the highlighted preset never contradicts the inputs.
 */
export function RpmFilterBar({
  range, setRange, selectPreset, setCustomRange, reset,
  lender, setLender, lenders = [], showLender = true,
  channel, setChannel, channels = [], showChannel = false,
}) {
  // Older callers passed only setRange; keep them working.
  const pick = selectPreset || ((label) => {
    const hit = PRESETS.find((p) => p[0] === label);
    const r = hit && hit[1] ? hit[1]() : null;
    setRange(r ? { label, ...r } : { ...range, label: CUSTOM });
  });
  const setCustom = setCustomRange
    || ((from, to) => setRange({ label: CUSTOM, from: from || null, to: to || null }));

  const box = "flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm";
  const input = "text-sm font-semibold text-gray-800 bg-transparent focus:outline-none";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className={box}>
        <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
        <span className="text-xs text-gray-500">From</span>
        <input type="date" aria-label="From date" className={input}
               value={range.from || ""} max={range.to || today()}
               onChange={(e) => setCustom(e.target.value, range.to)} />
      </div>

      <div className={box}>
        <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
        <span className="text-xs text-gray-500">To</span>
        <input type="date" aria-label="To date" className={input}
               value={range.to || ""} min={range.from || undefined} max={today()}
               onChange={(e) => setCustom(range.from, e.target.value)} />
      </div>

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

      {showLender && lenders.length > 0 && (
        <select
          value={lender}
          onChange={(e) => setLender(e.target.value)}
          className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
        >
          <option value="">All lenders</option>
          {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      )}

      {/* Opt-in per page. A channel control on a page whose endpoints ignore
          it is worse than no control: it looks like it filtered and did not. */}
      {showChannel && (
        <select
          value={channel || ""}
          onChange={(e) => setChannel(e.target.value)}
          className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
        >
          <option value="">All channels</option>
          {channels.map((c) => (
            <option key={c.channel} value={c.channel}>
              {c.channel}{c.loans != null ? ` (${c.loans.toLocaleString("en-IN")})` : ""}
            </option>
          ))}
        </select>
      )}

      {reset && (
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 border border-red-200 bg-white hover:bg-red-50 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      )}
    </div>
  );
}
