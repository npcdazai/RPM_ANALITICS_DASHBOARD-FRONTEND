import { Calendar, X } from "lucide-react";
import StickyFilterBar from "@/components/StickyFilterBar";
import { INTEL_PRESETS } from "../hooks/useIntelFilters";

export default function IntelFilterBar({
  filters,
  meta,
  className = "",
  /* Pinned to the top of the scroll area by default — intel tables run long
   * and the filters have to stay reachable. */
  sticky = true,
}) {
  const {
    from,
    to,
    basis,
    view,
    channel,
    lf,
    preset,
    isDateFixed,
    showBasis,
    setFrom,
    setTo,
    setBasis,
    setView,
    setChannel,
    setLf,
    setPreset,
    clearChannel,
  } = filters;

  const channelList = meta ? (view === "family" ? meta.families || [] : meta.channels || []) : [];
  const lenderList = meta?.lenders || [];

  const Shell = sticky ? StickyFilterBar : "div";

  return (
    <Shell {...(sticky ? {} : { className })}>
    <div className={`flex flex-wrap items-center gap-2.5 ${sticky ? className : ""}`}>
      {/* Date From */}
      <div
        className={`flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-2 shadow-sm ${
          isDateFixed ? "opacity-50 cursor-not-allowed bg-gray-50" : ""
        }`}
      >
        <Calendar className="w-4 h-4 text-gray-400" />
        <span className="text-xs text-gray-500 font-medium">From</span>
        <input
          type="date"
          value={from}
          max={to || undefined}
          disabled={isDateFixed}
          onChange={(e) => setFrom(e.target.value)}
          className={`text-sm font-semibold text-gray-700 border-none outline-none bg-transparent ${
            isDateFixed ? "cursor-not-allowed" : "cursor-pointer"
          }`}
        />
      </div>

      {/* Date To */}
      <div
        className={`flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-2 shadow-sm ${
          isDateFixed ? "opacity-50 cursor-not-allowed bg-gray-50" : ""
        }`}
      >
        <Calendar className="w-4 h-4 text-gray-400" />
        <span className="text-xs text-gray-500 font-medium">To</span>
        <input
          type="date"
          value={to}
          min={from || undefined}
          disabled={isDateFixed}
          onChange={(e) => setTo(e.target.value)}
          className={`text-sm font-semibold text-gray-700 border-none outline-none bg-transparent ${
            isDateFixed ? "cursor-not-allowed" : "cursor-pointer"
          }`}
        />
      </div>

      {/* Presets */}
      <select
        value={preset}
        disabled={isDateFixed}
        onChange={(e) => setPreset(e.target.value)}
        className={`text-xs font-semibold text-gray-700 border border-gray-200 rounded-xl px-3 py-2 bg-white shadow-sm outline-none focus:border-primary-500 ${
          isDateFixed ? "opacity-50 cursor-not-allowed bg-gray-50" : "cursor-pointer"
        }`}
      >
        {INTEL_PRESETS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>

      {/* Basis toggle (only on pages declaring showBasis) */}
      {showBasis && (
        <div className="inline-flex rounded-xl bg-gray-100 p-1 shadow-sm">
          {[
            ["cohort", "Signup cohort"],
            ["event", "Event dates"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBasis(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                basis === key
                  ? "bg-primary-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* View toggle (Channel / Campaign family) */}
      <div className="inline-flex rounded-xl bg-gray-100 p-1 shadow-sm">
        {[
          ["channel", "Channel"],
          ["family", "Campaign family"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setView(key);
              setChannel(""); // reset channel selection when toggling view
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              view === key
                ? "bg-primary-600 text-white"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Channel / Family Dropdown */}
      <div className="flex items-center gap-1.5">
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          className="text-xs font-medium text-gray-700 border border-gray-200 rounded-xl px-3 py-2 bg-white shadow-sm cursor-pointer outline-none focus:border-primary-500 max-w-[200px] truncate"
        >
          <option value="">
            {view === "family" ? "All campaign families" : "All channels"}
          </option>
          {channelList.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {channel && (
          <button
            type="button"
            onClick={clearChannel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary-100 text-primary-800 hover:bg-primary-200 transition-colors shadow-2xs"
            title="Clear channel filter"
          >
            <span className="max-w-[120px] truncate">{channel}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Lender Dropdown */}
      <select
        value={lf}
        onChange={(e) => setLf(e.target.value)}
        className="text-xs font-medium text-gray-700 border border-gray-200 rounded-xl px-3 py-2 bg-white shadow-sm cursor-pointer outline-none focus:border-primary-500 max-w-[180px] truncate"
      >
        <option value="">All lenders</option>
        {lenderList.map((l) => (
          <option key={l} value={l}>
            {l.split(" ")[0]}
          </option>
        ))}
        <option value="none">No lender assigned</option>
      </select>
    </div>
    </Shell>
  );
}
