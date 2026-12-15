import { Calendar, MapPin, Megaphone, Users, X } from "lucide-react";
import StickyFilterBar from "@/components/StickyFilterBar";
import { formatIndian } from "@/lib/format";
import { RANGE_PRESETS } from "../useKpiFilters";
import { useKpiOptions } from "../api";

/*
 * Global filter row shared by every level of the KPI explorer:
 *   [7D][30D][90D][YTD]  [From ▢ → To ▢]  [Region ▾] [Segment ▾] [Channel ▾]  [Clear]
 * State lives in the URL (useKpiFilters), so it follows the user down and back up.
 */
function Select({ icon: Icon, label, value, onChange, options, allLabel }) {
  return (
    <label className={`flex items-center gap-2 rounded-xl border px-3 py-2 shadow-sm bg-white min-w-0 ${
      value ? "border-primary-300 ring-1 ring-primary-100" : "border-gray-200"}`}>
      <Icon className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} title={label}
        className="text-sm font-medium text-gray-700 bg-transparent outline-none cursor-pointer max-w-[12rem] truncate">
        <option value="">{allLabel}</option>
        {value && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.value}{o.n != null ? ` (${formatIndian(o.n)})` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function KpiFilterBar({ filters, sticky = true }) {
  const { range, from, to, region, segment, channel, setRange, setCustom, setFilter, clearFilters, activeFilters } = filters;
  const opts = useKpiOptions(filters.apiParams).data;

  const Shell = sticky ? StickyFilterBar : "div";

  return (
    <Shell>
    <div className="card px-3 py-3 sm:px-4 flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Date range">
        {RANGE_PRESETS.map((p) => (
          <button key={p.key} type="button" role="radio" aria-checked={range === p.key} title={p.title}
            onClick={() => setRange(p.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              range === p.key ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
            {p.label}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={range === "custom"} title="Pick your own dates"
          onClick={() => setCustom(from, to)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            range === "custom" ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
          Custom
        </button>
      </div>

      <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm">
        <Calendar className="w-4 h-4 text-gray-400" aria-hidden="true" />
        <input type="date" aria-label="From" value={from} max={to}
          onChange={(e) => e.target.value && setCustom(e.target.value, to)}
          className="text-sm font-semibold text-gray-700 bg-transparent outline-none cursor-pointer w-[8.5rem]" />
        <span className="text-xs text-gray-400">to</span>
        <input type="date" aria-label="To" value={to} min={from}
          onChange={(e) => e.target.value && setCustom(from, e.target.value)}
          className="text-sm font-semibold text-gray-700 bg-transparent outline-none cursor-pointer w-[8.5rem]" />
      </div>

      <Select icon={MapPin} label="Region" allLabel="All regions" value={region}
        onChange={(v) => setFilter("region", v)} options={opts?.region ?? []} />
      <Select icon={Users} label="Customer segment" allLabel="All customers" value={segment}
        onChange={(v) => setFilter("segment", v)} options={opts?.segment ?? []} />
      <Select icon={Megaphone} label="Channel" allLabel="All channels" value={channel}
        onChange={(v) => setFilter("channel", v)} options={opts?.channel ?? []} />

      {activeFilters.length > 0 && (
        <button type="button" onClick={clearFilters}
          className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200">
          <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear filters
        </button>
      )}
    </div>
    </Shell>
  );
}
