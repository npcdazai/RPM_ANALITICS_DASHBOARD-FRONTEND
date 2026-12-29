import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CheckCircle2, Save, SlidersHorizontal, XCircle } from "lucide-react";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { notifyError } from "@/lib/notify";
import KPICard from "@/components/common/KPICard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { useRpmStandards, saveRpmStandards } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);
const fmtPp = (v) => (v == null ? "—" : `${v > 0 ? "+" : ""}${Number(v).toFixed(2)} pp`);

export default function RpmStandardsPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.standards.edit");
  const qc = useQueryClient();

  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const q = useRpmStandards({ date_from: filter.dateFrom || undefined, date_to: filter.dateTo || undefined, lender: filter.lender || undefined });

  const [drafts, setDrafts] = useState({});
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (q.data?.rows) {
      const m = {};
      for (const r of q.data.rows) {
        m[r.key] = { direction: r.direction, value: r.standard ?? "" };
      }
      setDrafts(m);
    }
  }, [q.data]);

  if (q.isPending) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const s = d.summary || {};
  const rows = d.rows || [];

  const updateDraft = (key, field, val) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || { direction: "higher", value: "" }), [field]: val },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      await saveRpmStandards({ standards: drafts, note: note.trim() || undefined });
      toast.success("Benchmark standards saved");
      setNote("");
      qc.invalidateQueries({ queryKey: ["/rpm/records/standards"] });
      qc.invalidateQueries({ queryKey: ["/rpm/records/rules"] });
    } catch (err) {
      notifyError(err, "Failed to save standards");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Standards &amp; Benchmarks</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Set target ratios for Acquisition, Journey, Collections &amp; Lender APIs — live actuals evaluated for {d.from} to {d.to}
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* No Channel Partner control: record standards are configuration, not sourced business. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/records/standards"]} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard label="Ratios tracked" value={s.total ?? rows.length} theme="blue" icon={SlidersHorizontal} subtitle={`Rules version v${d.rules_version || 1}`} />
        <KPICard label="Meeting standard" value={s.met ?? 0} theme="green" icon={CheckCircle2} sub="On or ahead of benchmark" />
        <KPICard label="Below standard" value={s.short ?? 0} theme={(s.short || 0) > 0 ? "red" : "green"} icon={XCircle} sub="Needs operational attention" />
      </div>

      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-800">Standards vs Actual performance</h3>
            <p className="text-xs text-gray-500">
              {canEdit ? "Edit benchmark percentages and direction, then Save to persist in qcm.rpm_rules." : "Read-only view (dash.standards.edit required to modify benchmarks)."}
            </p>
          </div>
          {canEdit && (
            <div className="flex items-center gap-2">
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)}
                placeholder="Revision note..." className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs w-48" />
              <button type="submit" disabled={saving}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-50">
                <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save benchmarks"}
              </button>
            </div>
          )}
        </div>

        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Metric Ratio</th>
              <th className="py-2 px-3 text-left">Rule Direction</th>
              <th className="py-2 px-3">Standard (%)</th>
              <th className="py-2 px-3">Actual (%)</th>
              <th className="py-2 px-3">Gap (pp)</th>
              <th className="py-2 px-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const dr = drafts[r.key] || { direction: r.direction, value: r.standard ?? "" };
              return (
                <tr key={r.key} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2.5 px-3 text-left font-semibold text-gray-800">{r.label}</td>
                  <td className="py-2.5 px-3 text-left">
                    {canEdit ? (
                      <select value={dr.direction} onChange={(e) => updateDraft(r.key, "direction", e.target.value)}
                        className="border border-gray-200 rounded px-2 py-1 text-xs bg-white">
                        <option value="higher">Higher is better</option>
                        <option value="lower">Lower is better</option>
                      </select>
                    ) : r.direction_label}
                  </td>
                  <td className="py-2.5 px-3">
                    {canEdit ? (
                      <input type="number" step="0.1" value={dr.value}
                        onChange={(e) => updateDraft(r.key, "value", e.target.value)}
                        className="w-24 text-right border border-gray-200 rounded px-2 py-1 text-xs font-semibold" />
                    ) : fmtPct(r.standard)}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-gray-900">{fmtPct(r.actual)}</td>
                  <td className={`py-2.5 px-3 font-semibold ${
                    r.status === "met" ? "text-emerald-700" : r.status === "short" ? "text-red-700" : "text-gray-400"
                  }`}>
                    {fmtPp(r.gap_pp)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {r.status === "met" && <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">Met</span>}
                    {r.status === "short" && <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 font-semibold">Short</span>}
                    {r.status == null && <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-400">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </div>
  );
}
