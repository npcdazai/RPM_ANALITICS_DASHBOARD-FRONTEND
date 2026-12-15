import { Calendar } from "lucide-react";
import StickyFilterBar from "@/components/StickyFilterBar";
import {
  PERIOD_PRESETS,
  CHANNEL_OPTIONS,
  LENDER_OPTIONS,
} from "@/constants/filters";

/*
 * Reusable page-level filter row.
 *
 *   [From ▢]  to  [To ▢]  [Today][Yesterday][Last 7…]  [All channels ▾]  [All lenders ▾]
 *
 *     const f = useGlobalFilters();
 *     <FilterBar filters={f} showChannel showLender />
 *
 * Every section can be toggled off — a page that only needs dates can drop
 * channel and lender.
 */

const QUICK_PRESET_KEYS = ["today", "yesterday", "last7", "last30", "mtd"];

export default function FilterBar({
  filters,
  showQuickPresets = true,
  showChannel = true,
  showLender = true,
  quickPresetKeys = QUICK_PRESET_KEYS,
  channelOptions = CHANNEL_OPTIONS,
  lenderOptions = LENDER_OPTIONS,
  className = "",
  /* Pinned to the top of the scroll area by default, so the filters stay
   * reachable on long pages. Pass sticky={false} where the bar sits inside a
   * card or modal that does its own scrolling. */
  sticky = true,
}) {
  const {
    dateFrom,
    dateTo,
    channel,
    lender,
    period,
    setDateFrom,
    setDateTo,
    setChannel,
    setLender,
    setPreset,
  } = filters;

  const quickPresets = PERIOD_PRESETS.filter((p) =>
    quickPresetKeys.includes(p.key),
  );

  const Shell = sticky ? StickyFilterBar : "div";
  const shellProps = sticky ? {} : { className };

  return (
    <Shell {...shellProps}>
    <div className={`flex flex-wrap items-center gap-2 ${sticky ? className : ""}`}>
      <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
        <Calendar className="w-4 h-4 text-gray-400" />
        <span className="text-xs text-gray-500 font-medium">From</span>
        <input
          type="date"
          value={dateFrom}
          max={dateTo || undefined}
          onChange={(e) => setDateFrom(e.target.value)}
          className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer"
        />
      </div>
      <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
        <Calendar className="w-4 h-4 text-gray-400" />
        <span className="text-xs text-gray-500 font-medium">To</span>
        <input
          type="date"
          value={dateTo}
          min={dateFrom || undefined}
          onChange={(e) => setDateTo(e.target.value)}
          className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer"
        />
      </div>

      {showQuickPresets &&
        quickPresets.map((p) => {
          const active = period === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setPreset(p.key)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? "bg-primary-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {p.label}
            </button>
          );
        })}

      {showChannel && (
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          className="text-sm font-medium text-gray-700 border border-gray-200 rounded-xl px-3 py-2.5 bg-white shadow-sm cursor-pointer outline-none focus:border-primary-500"
        >
          {channelOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}

      {showLender && (
        <select
          value={lender}
          onChange={(e) => setLender(e.target.value)}
          className="text-sm font-medium text-gray-700 border border-gray-200 rounded-xl px-3 py-2.5 bg-white shadow-sm cursor-pointer outline-none focus:border-primary-500"
        >
          {lenderOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </div>
    </Shell>
  );
}
