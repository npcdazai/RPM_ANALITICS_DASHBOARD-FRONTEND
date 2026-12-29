import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Bookmark, Calendar, Check, ChevronDown, Filter, Info, Plus, RotateCcw,
  Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import StickyFilterBar from "@/components/StickyFilterBar";
import { ENTERPRISE_PRESETS } from "@/features/rpm/filters";
import {
  deleteRpmBiPreset, saveRpmBiPreset, useRpmBiMeta, useRpmBiPresets,
} from "@/features/rpm/api";
import { useQueryClient } from "@tanstack/react-query";

function MultiSelectPopover({ label, options = [], selected = [], onChange, renderLabel }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((o) => {
      const lbl = (renderLabel ? renderLabel(o) : String(o)).toLowerCase();
      return !q || lbl.includes(q);
    });
  }, [options, search, renderLabel]);

  const toggle = (val) => {
    if (selected.includes(val)) onChange(selected.filter((x) => x !== val));
    else onChange([...selected, val]);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
          selected.length
            ? "bg-primary-50 border-primary-400 text-primary-800"
            : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
        } shadow-sm`}
      >
        <span>{label}</span>
        {selected.length > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-primary-600 text-white text-[10px]">
            {selected.length}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
          <div className="p-2 border-b border-gray-100 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="w-full text-xs outline-none bg-transparent"
            />
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] font-semibold text-primary-700 hover:underline shrink-0"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto py-1 divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <p className="text-xs text-gray-400 px-3 py-3 text-center">No matches</p>
            ) : (
              filtered.map((opt) => {
                const val = typeof opt === "object" ? opt.key : opt;
                const lbl = renderLabel ? renderLabel(opt) : (typeof opt === "object" ? opt.label : opt);
                const checked = selected.includes(val);
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => toggle(val)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-primary-50/70"
                  >
                    <span className="truncate text-gray-700">{lbl}</span>
                    {checked && <Check className="w-3.5 h-3.5 text-primary-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Unified Enterprise BI Filter Bar (§6).
 *
 * Props:
 *   state            return value from useEnterpriseFilter()
 *   scope            preset scope string ("global" | "explorer" | ...)
 *   showCompare      show period comparison mode dropdown (default true)
 *   sticky           pin on scroll via StickyFilterBar (default true)
 *   rightExtra       optional action buttons (e.g. Export CSV/XLSX)
 */
export default function RpmBiFilterBar({
  state,
  scope = "global",
  showCompare = true,
  sticky = true,
  rightExtra = null,
  // true: the shared RpmFilterBar above owns dates and Lender, so this panel
  // hides its own date presets/inputs and its Lenders slice (round 2).
  sharedFilter = false,
}) {
  const qc = useQueryClient();
  const metaQ = useRpmBiMeta();
  const presetsQ = useRpmBiPresets();
  const meta = metaQ.data || {};
  const savedPresets = presetsQ.data || [];

  const { range, setRange, dims, setDim, clearAll, applySaved, chips, snapshot } = state;
  const [moreOpen, setMoreOpen] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [presetShared, setPresetShared] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSavePreset = async (e) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    setSaving(true);
    try {
      await saveRpmBiPreset({
        name: presetName.trim(),
        scope,
        filters: snapshot,
        is_shared: presetShared,
      });
      toast.success("Filter preset saved");
      setPresetName("");
      qc.invalidateQueries({ queryKey: ["/rpm/bi/presets"] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Could not save preset");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePreset = async (id) => {
    try {
      await deleteRpmBiPreset(id);
      toast.success("Preset deleted");
      qc.invalidateQueries({ queryKey: ["/rpm/bi/presets"] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Delete failed");
    }
  };

  const Shell = sticky ? StickyFilterBar : "div";

  return (
    <Shell>
      <div className="space-y-2.5">
        {/* Primary Date + Facet Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!sharedFilter && (<>
            {ENTERPRISE_PRESETS.map(([label, resolve]) => (
              <button
                key={label}
                type="button"
                onClick={() => setRange({ label, ...resolve() })}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  range.label === label
                    ? "bg-primary-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            ))}

            <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <input
                type="date"
                aria-label="Date from"
                value={range.from || ""}
                max={range.to || undefined}
                onChange={(e) => setRange({ label: "Custom", from: e.target.value || null, to: range.to })}
                className="text-xs font-semibold text-gray-700 bg-transparent outline-none cursor-pointer"
              />
              <span className="text-gray-400 text-xs">to</span>
              <input
                type="date"
                aria-label="Date to"
                value={range.to || ""}
                min={range.from || undefined}
                onChange={(e) => setRange({ label: "Custom", from: range.from, to: e.target.value || null })}
                className="text-xs font-semibold text-gray-700 bg-transparent outline-none cursor-pointer"
              />
            </div>

            </>)}

            {showCompare && (
              <select
                aria-label="Comparison baseline"
                value={dims.compareMode}
                onChange={(e) => setDim("compareMode", e.target.value)}
                className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm outline-none"
              >
                <option value="prev_period">vs Prior Period</option>
                <option value="prev_month">vs Prior Month</option>
                <option value="none">No Comparison</option>
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setPresetOpen((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 shadow-sm"
              >
                <Bookmark className="w-3.5 h-3.5 text-primary-600" />
                Presets ({savedPresets.length})
              </button>

              {presetOpen && (
                <div className="absolute right-0 mt-1.5 w-72 bg-white rounded-xl shadow-xl border border-gray-200 z-50 p-3 space-y-3">
                  <form onSubmit={handleSavePreset} className="space-y-2">
                    <p className="text-xs font-semibold text-gray-800">Save current view</p>
                    <div className="flex gap-1.5">
                      <input
                        value={presetName}
                        onChange={(e) => setPresetName(e.target.value)}
                        placeholder="Preset name..."
                        maxLength={60}
                        className="flex-1 text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-primary-500"
                      />
                      <button
                        type="submit"
                        disabled={saving || !presetName.trim()}
                        className="px-2.5 py-1.5 rounded-lg bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700 disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <label className="flex items-center gap-1.5 text-[11px] text-gray-500">
                      <input
                        type="checkbox"
                        checked={presetShared}
                        onChange={(e) => setPresetShared(e.target.checked)}
                      />
                      Share with team
                    </label>
                  </form>

                  <div className="border-t border-gray-100 pt-2 max-h-44 overflow-y-auto space-y-1">
                    {savedPresets.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-2">No saved presets yet</p>
                    ) : (
                      savedPresets.map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-primary-50">
                          <button
                            type="button"
                            onClick={() => {
                              applySaved(p.filters);
                              setPresetOpen(false);
                              toast.success(`Applied "${p.name}"`);
                            }}
                            className="flex-1 text-left text-xs font-medium text-gray-700 truncate"
                          >
                            {p.name}
                            <span className="ml-1.5 text-[10px] text-gray-400">
                              {p.is_shared ? "shared" : "private"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePreset(p.id)}
                            className="text-gray-400 hover:text-red-600"
                            title="Delete preset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {rightExtra}
          </div>
        </div>

        {/* Multi-Dimensional Facet Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 uppercase mr-1">
            <Filter className="w-3 h-3" /> Slice
          </span>
          {!sharedFilter && (
            <MultiSelectPopover
              label="Lenders"
              options={meta.lenders || []}
              selected={dims.lenders}
              onChange={(v) => setDim("lenders", v)}
            />
          )}
          <MultiSelectPopover
            label="Stage"
            options={meta.steps || []}
            selected={dims.stages}
            onChange={(v) => setDim("stages", v)}
            renderLabel={(o) => o.label || o}
          />
          <MultiSelectPopover
            label="Source"
            options={meta.sources || []}
            selected={dims.sources}
            onChange={(v) => setDim("sources", v)}
          />
          <MultiSelectPopover
            label="Campaign"
            options={meta.campaigns || []}
            selected={dims.campaigns}
            onChange={(v) => setDim("campaigns", v)}
          />
          <MultiSelectPopover
            label="State"
            options={meta.states || []}
            selected={dims.states}
            onChange={(v) => setDim("states", v)}
          />
          <MultiSelectPopover
            label="Employment"
            options={meta.empTypes || ["Salaried", "Self-Employed"]}
            selected={dims.empTypes}
            onChange={(v) => setDim("empTypes", v)}
          />
          <MultiSelectPopover
            label="Platform"
            options={meta.platforms || ["web", "app", "mobile"]}
            selected={dims.platforms}
            onChange={(v) => setDim("platforms", v)}
          />

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              moreOpen
                ? "bg-primary-600 text-white border-primary-600"
                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
            } shadow-sm`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            More Filters
          </button>

          {chips.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear ({chips.length})
            </button>
          )}
        </div>

        {/* Expanded Numeric Ranges, Customer Segment & Status Panel */}
        {moreOpen && (
          <div className="bg-white rounded-xl border border-primary-100 p-3 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-gray-600">WF Status / Disbursal Status</label>
              <div className="flex flex-wrap gap-1.5">
                <MultiSelectPopover
                  label="WF Status"
                  options={meta.wf_statuses || ["in_progress", "rejected", "completed"]}
                  selected={dims.wfStatuses}
                  onChange={(v) => setDim("wfStatuses", v)}
                />
                <MultiSelectPopover
                  label="Loan Status"
                  options={meta.loan_statuses || []}
                  selected={dims.loanStatuses}
                  onChange={(v) => setDim("loanStatuses", v)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-600">Customer Type &amp; Disbursal State</label>
              <div className="flex gap-1.5">
                <select
                  value={dims.customerType}
                  onChange={(e) => setDim("customerType", e.target.value)}
                  className="flex-1 border border-gray-200 rounded-lg px-2 py-1.5 bg-white outline-none"
                >
                  <option value="">All customers</option>
                  <option value="new">New customer</option>
                  <option value="returning">Returning borrower</option>
                </select>
                <select
                  value={dims.disbStatus}
                  onChange={(e) => setDim("disbStatus", e.target.value)}
                  className="flex-1 border border-gray-200 rounded-lg px-2 py-1.5 bg-white outline-none"
                >
                  <option value="">All disbursals</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending queue</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-600">Loan Amount &amp; Income Range (₹)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  placeholder="Min loan ₹"
                  value={dims.loanAmtMin}
                  onChange={(e) => setDim("loanAmtMin", e.target.value)}
                  className="border border-gray-200 rounded-lg px-2 py-1.5 outline-none"
                />
                <input
                  type="number"
                  placeholder="Max loan ₹"
                  value={dims.loanAmtMax}
                  onChange={(e) => setDim("loanAmtMax", e.target.value)}
                  className="border border-gray-200 rounded-lg px-2 py-1.5 outline-none"
                />
                <input
                  type="number"
                  placeholder="Min income ₹"
                  value={dims.incMin}
                  onChange={(e) => setDim("incMin", e.target.value)}
                  className="border border-gray-200 rounded-lg px-2 py-1.5 outline-none"
                />
                <input
                  type="number"
                  placeholder="Max income ₹"
                  value={dims.incMax}
                  onChange={(e) => setDim("incMax", e.target.value)}
                  className="border border-gray-200 rounded-lg px-2 py-1.5 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-600">City &amp; Rejection Reason</label>
              <div className="flex flex-col gap-1.5">
                <MultiSelectPopover
                  label="Cities"
                  options={meta.cities || []}
                  selected={dims.cities}
                  onChange={(v) => setDim("cities", v)}
                />
                <select
                  value={dims.rejectionReason}
                  onChange={(e) => setDim("rejectionReason", e.target.value)}
                  className="border border-gray-200 rounded-lg px-2 py-1.5 bg-white outline-none"
                >
                  <option value="">All rejection reasons</option>
                  {(meta.rejection_reasons || []).map((r) => (
                    <option key={r} value={r}>{r.slice(0, 60)}</option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-amber-700 flex items-center gap-1 mt-1" title={meta.unavailable_filters?.credit_score}>
                <Info className="w-3 h-3 shrink-0" />
                CIBIL filter disabled (upstream CIBIL 401; 0 scores in DB)
              </p>
            </div>
          </div>
        )}

        {/* Active Filter Chips */}
        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <span
                key={c.key}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary-100 text-primary-900"
              >
                {c.label}
                <button
                  type="button"
                  onClick={c.onRemove}
                  className="text-primary-700 hover:text-red-700"
                  aria-label={`Remove ${c.label}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
