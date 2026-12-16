import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { BookOpen, Plus, Save, Trash2 } from "lucide-react";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { notifyError } from "@/lib/notify";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { useRpmRules, saveRpmRules } from "@/features/rpm/api";

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function RpmRulesPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.rules.edit");
  const qc = useQueryClient();

  const q = useRpmRules();
  const [rules, setRules] = useState(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (q.data?.rules) {
      setRules(JSON.parse(JSON.stringify(q.data.rules)));
    }
  }, [q.data]);

  if (q.isPending && !rules) return <LoadingSpinner />;
  if (q.isError && !rules) return <ErrorState error={q.error} onRetry={q.refetch} />;
  if (!rules) return null;

  const history = q.data?.history || [];
  const lendersKnown = q.data?.lenders_known || [];
  const costs = rules.costs || {};
  const gst = rules.gst || {};

  const updateArr = (key, idx, field, val) => {
    setRules((prev) => {
      const next = [...(prev[key] || [])];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, [key]: next };
    });
  };

  const addArrRow = (key, row) => {
    setRules((prev) => ({ ...prev, [key]: [...(prev[key] || []), row] }));
  };

  const removeArrRow = (key, idx) => {
    setRules((prev) => ({ ...prev, [key]: (prev[key] || []).filter((_, i) => i !== idx) }));
  };

  const updateGstLender = (idx, field, val) => {
    setRules((prev) => {
      const g = { ...(prev.gst || {}) };
      const ls = [...(g.lenders || [])];
      ls[idx] = { ...ls[idx], [field]: val };
      g.lenders = ls;
      return { ...prev, gst: g };
    });
  };

  const handleSave = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      await saveRpmRules({ rules, note: note.trim() || undefined });
      toast.success("Commercial rules saved — new version active across Economics & Forecast");
      setNote("");
      qc.invalidateQueries({ queryKey: ["/rpm/records/rules"] });
      qc.invalidateQueries({ queryKey: ["/rpm/money/economics"] });
      qc.invalidateQueries({ queryKey: ["/rpm/money/forecast"] });
    } catch (err) {
      notifyError(err, "Failed to save rules");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary-600" /> Commercial Rules
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Versioned revenue sharing, GST classification, bounce/penal split, and unit cost parameters (v{q.data?.version || 1} · saved {q.data?.saved_at || "seed"})
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* Save bar */}
      {canEdit && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-gray-600">
            Every save records a new immutable audit revision in <code>qcm.rpm_rules</code>.
          </div>
          <div className="flex items-center gap-2">
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Change summary / approval note..." className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs w-64" />
            <button type="button" disabled={saving} onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-50">
              <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save rules"}
            </button>
          </div>
        </div>
      )}

      {/* 1. AF Share by Channel / Source */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-800">1. Assessment fee share by channel / UTM source</h2>
          {canEdit && (
            <button type="button" onClick={() => addArrRow("af_share", { channel: "*", share_pct: 50, window_days: 30, effective_from: todayIso() })}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-50 text-primary-700 text-xs font-semibold hover:bg-primary-100">
              <Plus className="w-3.5 h-3.5" /> Add row
            </button>
          )}
        </div>
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3">Source / Channel (&apos;*&apos; default)</th>
              <th className="py-2 px-3">Partner Share (%)</th>
              <th className="py-2 px-3">Window (days)</th>
              <th className="py-2 px-3">Effective From</th>
              {canEdit && <th className="py-2 px-3 w-10"></th>}
            </tr>
          </thead>
          <tbody>
            {(rules.af_share || []).map((row, idx) => (
              <tr key={idx} className="border-b border-gray-100">
                <td className="py-2 px-3">
                  <input disabled={!canEdit} value={row.channel} onChange={(e) => updateArr("af_share", idx, "channel", e.target.value)}
                    className="border border-gray-200 rounded px-2 py-1 text-xs w-56" />
                </td>
                <td className="py-2 px-3">
                  <input disabled={!canEdit} type="number" step="0.5" value={row.share_pct} onChange={(e) => updateArr("af_share", idx, "share_pct", Number(e.target.value))}
                    className="border border-gray-200 rounded px-2 py-1 text-xs w-24 text-right" />
                </td>
                <td className="py-2 px-3">
                  <input disabled={!canEdit} type="number" value={row.window_days} onChange={(e) => updateArr("af_share", idx, "window_days", Number(e.target.value))}
                    className="border border-gray-200 rounded px-2 py-1 text-xs w-24 text-right" />
                </td>
                <td className="py-2 px-3">
                  <input disabled={!canEdit} type="date" value={row.effective_from} onChange={(e) => updateArr("af_share", idx, "effective_from", e.target.value)}
                    className="border border-gray-200 rounded px-2 py-1 text-xs" />
                </td>
                {canEdit && (
                  <td className="py-2 px-3">
                    <button type="button" onClick={() => removeArrRow("af_share", idx)} className="text-gray-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* 2. GST & Commission Terms per Lender */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-gray-800">2. Lender PF / Interest share &amp; GST classification</h2>
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-gray-600">
              GST Rate (%):
              <input disabled={!canEdit} type="number" step="0.5" value={gst.rate_pct ?? 18}
                onChange={(e) => setRules((p) => ({ ...p, gst_pct: Number(e.target.value), gst: { ...(p.gst || {}), rate_pct: Number(e.target.value) } }))}
                className="w-20 border border-gray-200 rounded px-2 py-1 text-right font-semibold" />
            </label>
            <label className="flex items-center gap-1.5 text-gray-600">
              Interest Service Tax:
              <select disabled={!canEdit} value={gst.interest_classification || "TAXABLE_SERVICE"}
                onChange={(e) => setRules((p) => ({ ...p, gst: { ...(p.gst || {}), interest_classification: e.target.value } }))}
                className="border border-gray-200 rounded px-2 py-1 bg-white">
                <option value="TAXABLE_SERVICE">Taxable (GST applies)</option>
                <option value="EXEMPT">Exempt</option>
              </select>
            </label>
          </div>
        </div>
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3">Lender</th>
              <th className="py-2 px-3">AF Collection Mode</th>
              <th className="py-2 px-3">PF Share (% of Principal)</th>
              <th className="py-2 px-3">Interest Share (% of Principal)</th>
            </tr>
          </thead>
          <tbody>
            {(gst.lenders || []).map((row, idx) => (
              <tr key={idx} className="border-b border-gray-100">
                <td className="py-2 px-3 font-medium text-gray-800">{row.lender}</td>
                <td className="py-2 px-3">
                  <select disabled={!canEdit} value={row.af_mode} onChange={(e) => updateGstLender(idx, "af_mode", e.target.value)}
                    className="border border-gray-200 rounded px-2 py-1 text-xs bg-white">
                    <option value="direct">Direct (RapidMoney collects AF)</option>
                    <option value="via_lender">Via lender (remitted ex-GST)</option>
                  </select>
                </td>
                <td className="py-2 px-3">
                  <input disabled={!canEdit} type="number" step="0.25" value={row.pf_share_pct} onChange={(e) => updateGstLender(idx, "pf_share_pct", Number(e.target.value))}
                    className="border border-gray-200 rounded px-2 py-1 text-xs w-24 text-right" />
                </td>
                <td className="py-2 px-3">
                  <input disabled={!canEdit} type="number" step="0.05" value={row.interest_share_pct} onChange={(e) => updateGstLender(idx, "interest_share_pct", Number(e.target.value))}
                    className="border border-gray-200 rounded px-2 py-1 text-xs w-24 text-right" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* 3. Charges Sharing (Bounce / Penal) & Unit Costs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">3. Bounce &amp; Penal charge sharing</h2>
            {canEdit && (
              <button type="button" onClick={() => addArrRow("charges_share", { lender: lendersKnown[0] || "", charge_type: "bounce", rpm_share_pct: 100, effective_from: todayIso() })}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-50 text-primary-700 text-xs font-semibold">
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            )}
          </div>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-2 px-2">Lender</th>
                <th className="py-2 px-2">Charge</th>
                <th className="py-2 px-2">RapidMoney %</th>
                <th className="py-2 px-2">From</th>
                {canEdit && <th className="py-2 px-2 w-8"></th>}
              </tr>
            </thead>
            <tbody>
              {(rules.charges_share || []).map((row, idx) => (
                <tr key={idx} className="border-b border-gray-100">
                  <td className="py-1.5 px-2">
                    <select disabled={!canEdit} value={row.lender} onChange={(e) => updateArr("charges_share", idx, "lender", e.target.value)}
                      className="border border-gray-200 rounded px-2 py-1 text-xs bg-white max-w-[180px]">
                      {lendersKnown.map((ln) => <option key={ln} value={ln}>{ln}</option>)}
                    </select>
                  </td>
                  <td className="py-1.5 px-2">
                    <select disabled={!canEdit} value={row.charge_type} onChange={(e) => updateArr("charges_share", idx, "charge_type", e.target.value)}
                      className="border border-gray-200 rounded px-2 py-1 text-xs bg-white">
                      <option value="bounce">bounce</option>
                      <option value="penal">penal</option>
                    </select>
                  </td>
                  <td className="py-1.5 px-2">
                    <input disabled={!canEdit} type="number" step="5" value={row.rpm_share_pct} onChange={(e) => updateArr("charges_share", idx, "rpm_share_pct", Number(e.target.value))}
                      className="border border-gray-200 rounded px-2 py-1 text-xs w-20 text-right" />
                  </td>
                  <td className="py-1.5 px-2">
                    <input disabled={!canEdit} type="date" value={row.effective_from} onChange={(e) => updateArr("charges_share", idx, "effective_from", e.target.value)}
                      className="border border-gray-200 rounded px-2 py-1 text-xs" />
                  </td>
                  {canEdit && (
                    <td className="py-1.5 px-2">
                      <button type="button" onClick={() => removeArrRow("charges_share", idx)} className="text-gray-400 hover:text-red-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-gray-800">4. Variable unit &amp; monthly fixed costs (₹)</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              ["per_signup", "Per Workflow / Lead (₹)"],
              ["per_af", "Per AF Payment (₹)"],
              ["per_disbursal", "Per Disbursal (₹)"],
              ["overhead_per_month", "Monthly Overhead (₹)"],
            ].map(([ck, label]) => (
              <label key={ck} className="block bg-gray-50 border border-gray-100 rounded-xl p-3">
                <span className="text-gray-500 font-medium">{label}</span>
                <input
                  disabled={!canEdit}
                  type="number"
                  step="1"
                  value={costs[ck] ?? 0}
                  onChange={(e) => setRules((p) => ({ ...p, costs: { ...(p.costs || {}), [ck]: Number(e.target.value) } }))}
                  className="mt-1 w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm font-bold text-gray-800 bg-white text-right"
                />
              </label>
            ))}
          </div>

          <div className="pt-2">
            <h3 className="text-xs font-bold text-gray-700 mb-2">Revision history</h3>
            <div className="max-h-40 overflow-y-auto space-y-1.5">
              {history.map((h) => (
                <div key={h.version} className="flex justify-between text-xs px-2.5 py-1.5 rounded bg-gray-50 border border-gray-100">
                  <span><b>v{h.version}</b> · {h.note}</span>
                  <span className="text-gray-500">{h.saved_by} · {h.saved_at}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
