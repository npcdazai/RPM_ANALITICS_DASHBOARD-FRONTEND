import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Plus, Save, Trash2 } from "lucide-react";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { useIntelRules, useIntelMeta, saveRules } from "../api";
import { todayIST } from "../hooks/useIntelFilters";
import { notifyError } from "@/lib/notify";
import { CHARGE_TYPES, chargeRows } from "../lib/segments";

export default function RulesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canEdit = hasPermission(user, "dash.rules.edit");

  const rulesQuery = useIntelRules();
  const metaQuery = useIntelMeta();

  const [rules, setRules] = useState(null);
  const [who, setWho] = useState(user?.username || "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Sync state from query data
  useEffect(() => {
    if (rulesQuery.data?.rules) {
      setRules(JSON.parse(JSON.stringify(rulesQuery.data.rules)));
    }
  }, [rulesQuery.data]);

  const meta = metaQuery.data;
  const channelsList = ["*", ...(meta?.channels || []), ...(meta?.families || [])];
  const lendersList = meta?.lenders || [];

  if (rulesQuery.isPending && !rules) {
    return (
      <div className="py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (rulesQuery.isError && !rules) {
    return <ErrorState error={rulesQuery.error} onRetry={rulesQuery.refetch} />;
  }

  if (!rules) return null;

  // Row operations for af_share
  const addShareRow = () => {
    setRules((prev) => ({
      ...prev,
      af_share: [
        ...(prev.af_share || []),
        { channel: "", share_pct: 50, window_days: 30, effective_from: todayIST() },
      ],
    }));
  };

  const removeShareRow = (idx) => {
    setRules((prev) => ({
      ...prev,
      af_share: prev.af_share.filter((_, i) => i !== idx),
    }));
  };

  const updateShareRow = (idx, field, val) => {
    setRules((prev) => {
      const copy = [...(prev.af_share || [])];
      copy[idx] = { ...copy[idx], [field]: val };
      return { ...prev, af_share: copy };
    });
  };

  // Row operations for lenders
  const addLenderRow = () => {
    setRules((prev) => ({
      ...prev,
      lenders: [
        ...(prev.lenders || []),
        { lender: "", client_share_pct: 0, effective_from: todayIST(), settle_days: 14 },
      ],
    }));
  };

  const removeLenderRow = (idx) => {
    setRules((prev) => ({
      ...prev,
      lenders: prev.lenders.filter((_, i) => i !== idx),
    }));
  };

  const updateLenderRow = (idx, field, val) => {
    setRules((prev) => {
      const copy = [...(prev.lenders || [])];
      copy[idx] = { ...copy[idx], [field]: val };
      return { ...prev, lenders: copy };
    });
  };

  // Row operations for charges_share (per lender × charge type, % QuickMoney keeps)
  const charges = chargeRows(rules.charges_share);
  const setCharges = (rows) => setRules((prev) => ({ ...prev, charges_share: rows }));
  const addChargeRow = () =>
    setCharges([...charges, { lender: "", charge_type: "bounce", qm_share_pct: 100, effective_from: todayIST() }]);
  const removeChargeRow = (idx) => setCharges(charges.filter((_, i) => i !== idx));
  const updateChargeRow = (idx, field, val) =>
    setCharges(charges.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));

  // Row operations for gst.lenders
  const updateGstLenderRow = (idx, field, val) => {
    setRules((prev) => {
      const gstCopy = { ...(prev.gst || {}) };
      const lendersCopy = [...(gstCopy.lenders || [])];
      lendersCopy[idx] = { ...lendersCopy[idx], [field]: val };
      gstCopy.lenders = lendersCopy;
      return { ...prev, gst: gstCopy };
    });
  };

  const handleSave = async () => {
    if (!canEdit) return;

    // Client-side validations
    for (const s of rules.af_share || []) {
      if (s.share_pct < 0 || s.share_pct > 100) {
        toast.error(`AF Share % must be between 0 and 100 (got ${s.share_pct})`);
        return;
      }
    }
    for (const l of rules.lenders || []) {
      if (l.client_share_pct < 0 || l.client_share_pct > 15) {
        toast.error(`Lender client share % must be between 0 and 15 (got ${l.client_share_pct})`);
        return;
      }
    }
    for (const c of charges) {
      if (c.qm_share_pct < 0 || c.qm_share_pct > 100) {
        toast.error(`Charges: QuickMoney % must be between 0 and 100 (got ${c.qm_share_pct})`);
        return;
      }
    }
    for (const g of rules.gst?.lenders || []) {
      if (g.pf_share_pct < 0 || g.pf_share_pct > 15) {
        toast.error(`QM PF share % must be between 0 and 15 (got ${g.pf_share_pct})`);
        return;
      }
      if (g.interest_share_pct < 0 || g.interest_share_pct > 5) {
        toast.error(`QM interest share % must be between 0 and 5 (got ${g.interest_share_pct})`);
        return;
      }
    }

    setSaving(true);
    try {
      const cleanRules = { ...rules };
      delete cleanRules._saved_at;

      await saveRules({
        rules: cleanRules,
        who: who.trim() || undefined,
        note: note.trim() || undefined,
      });

      toast.success("Saved ✓ — every page now uses these rules.");
      await qc.invalidateQueries({ queryKey: ["/intel/rules"] });
      await qc.invalidateQueries({ queryKey: ["/intel/meta"] });
      setNote("");
    } catch (err) {
      notifyError(err, "Failed to save commercial rules.");
    } finally {
      setSaving(false);
    }
  };

  const history = rulesQuery.data?.history || [];
  const costs = rules.costs || {};
  const gst = rules.gst || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="page-title">Commercial rules</h1>
        <p className="text-sm text-gray-500 mt-1">
          Which sharing and commission rules drive every number?
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Confirmed Rules */}
        <section className="card p-5">
          <h2 className="text-sm font-bold text-gray-900 mb-2">Confirmed rules</h2>
          <div className="text-xs text-gray-700 space-y-1.5 leading-relaxed bg-gray-50/70 p-4 rounded-xl border border-gray-100">
            <p>1. Revenue = assessment fee (actual amount paid) + commission on disbursal.</p>
            <p>2. Channel partners share <b>AF only</b> — never the lender commission.</p>
            <p>
              3. AF qualifies for sharing only if paid within the channel&apos;s window (default 30 days) of
              signup; later AF stays 100% with QuickMoney. The original channel is kept for analysis.
            </p>
            <p>
              4. QuickMoney disbursal income = processing fee (15% of loan, actual) − lender&apos;s client
              share (% of loan), net of GST — same logic as the Loan MIS PF sheet.
            </p>
          </div>
        </section>

        {/* AF share by channel */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">AF share by channel</h2>
            {canEdit && (
              <button
                type="button"
                onClick={addShareRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add channel term
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                  <th className="px-4 py-2.5 font-semibold text-gray-600">
                    Channel / source / campaign family (&apos;*&apos; = all others)
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Share %</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Window days</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">
                    Effective from (AF payment date)
                  </th>
                  {canEdit && <th className="px-4 py-2.5 w-12"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(rules.af_share || []).map((term, i) => (
                  <tr key={i} className="hover:bg-gray-50/60">
                    <td className="px-4 py-2">
                      <input
                        disabled={!canEdit}
                        list="channels-list"
                        value={term.channel}
                        onChange={(e) => updateShareRow(i, "channel", e.target.value)}
                        className="w-full max-w-md px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        disabled={!canEdit}
                        value={term.share_pct}
                        onChange={(e) => updateShareRow(i, "share_pct", Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min="1"
                        max="90"
                        disabled={!canEdit}
                        value={term.window_days}
                        onChange={(e) => updateShareRow(i, "window_days", Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="date"
                        disabled={!canEdit}
                        value={term.effective_from}
                        onChange={(e) => updateShareRow(i, "effective_from", e.target.value)}
                        className="px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    {canEdit && (
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeShareRow(i)}
                          className="p-1 rounded hover:bg-rose-50 text-rose-500 transition-colors"
                          title="Remove term"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
            <span>Company-direct sources (never share):</span>
            <input
              disabled={!canEdit}
              value={(rules.direct_channels || []).join(", ")}
              onChange={(e) =>
                setRules((prev) => ({
                  ...prev,
                  direct_channels: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                }))
              }
              placeholder="comma-separated UTM sources"
              className="flex-1 max-w-lg px-2.5 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
            />
          </div>
        </section>

        {/* Lender terms */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">Lender terms</h2>
            {canEdit && (
              <button
                type="button"
                onClick={addLenderRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add lender term
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Lender</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Client share % of loan</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">
                    Effective from (disbursal date)
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">
                    Commission settles after (days)
                  </th>
                  {canEdit && <th className="px-4 py-2.5 w-12"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(rules.lenders || []).map((term, i) => (
                  <tr key={i} className="hover:bg-gray-50/60">
                    <td className="px-4 py-2">
                      <input
                        disabled={!canEdit}
                        list="lenders-list"
                        value={term.lender}
                        onChange={(e) => updateLenderRow(i, "lender", e.target.value)}
                        className="w-full max-w-xs px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="15"
                        disabled={!canEdit}
                        value={term.client_share_pct}
                        onChange={(e) =>
                          updateLenderRow(i, "client_share_pct", Number(e.target.value))
                        }
                        className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="date"
                        disabled={!canEdit}
                        value={term.effective_from}
                        onChange={(e) => updateLenderRow(i, "effective_from", e.target.value)}
                        className="px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min="0"
                        max="120"
                        disabled={!canEdit}
                        value={term.settle_days}
                        onChange={(e) => updateLenderRow(i, "settle_days", Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    {canEdit && (
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeLenderRow(i)}
                          className="p-1 rounded hover:bg-rose-50 text-rose-500 transition-colors"
                          title="Remove term"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-gray-100 flex flex-wrap items-center gap-4 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <span>GST % on QuickMoney&apos;s share:</span>
              <input
                type="number"
                step="0.1"
                disabled={!canEdit}
                value={rules.gst_pct ?? 18}
                onChange={(e) =>
                  setRules((prev) => ({ ...prev, gst_pct: Number(e.target.value) }))
                }
                className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
            <span className="text-gray-300">·</span>
            <div className="flex items-center gap-2">
              <span>Partner AF payout after (days):</span>
              <input
                type="number"
                disabled={!canEdit}
                value={rules.partner_payout_days ?? 30}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    partner_payout_days: Number(e.target.value),
                  }))
                }
                className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
          </div>
        </section>

        {/* Charges sharing with lenders (11-Dec-2026) */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Charges sharing with lenders</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                % of each customer charge QuickMoney keeps (the lender gets the rest), per lender and charge
                type, picked by the payment date. A lender without a row: 100% QuickMoney.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={addChargeRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add charge term
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Lender</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Charge type</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">QuickMoney keeps %</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Lender gets %</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Effective from (payment date)</th>
                  {canEdit && <th className="px-4 py-2.5 w-12"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {charges.map((term, i) => (
                  <tr key={i} className="hover:bg-gray-50/60">
                    <td className="px-4 py-2">
                      <input
                        disabled={!canEdit}
                        list="lenders-list"
                        value={term.lender}
                        onChange={(e) => updateChargeRow(i, "lender", e.target.value)}
                        className="w-full max-w-xs px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <select
                        disabled={!canEdit}
                        value={term.charge_type}
                        onChange={(e) => updateChargeRow(i, "charge_type", e.target.value)}
                        className="px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none bg-white"
                      >
                        {CHARGE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t === "bounce" ? "Bounce charge" : "Penal / late charge"}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        disabled={!canEdit}
                        value={term.qm_share_pct}
                        onChange={(e) => updateChargeRow(i, "qm_share_pct", Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    <td className="px-4 py-2 text-gray-600">{100 - Number(term.qm_share_pct || 0)}%</td>
                    <td className="px-4 py-2">
                      <input
                        type="date"
                        disabled={!canEdit}
                        value={term.effective_from}
                        onChange={(e) => updateChargeRow(i, "effective_from", e.target.value)}
                        className="px-2 py-1 rounded border border-gray-200 text-xs font-medium focus:border-primary-500 outline-none"
                      />
                    </td>
                    {canEdit && (
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeChargeRow(i)}
                          className="p-1 rounded hover:bg-rose-50 text-rose-500 transition-colors"
                          title="Remove term"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-gray-100 text-[11px] text-gray-500">
            Charges data: lending_loans.charges → overdue → bounce_charge / penal_charge (applied). Which charge a
            payment settles is not recorded, so collected charges are split pro rata to the applied amounts.
          </div>
        </section>

        {/* GST & net revenue terms */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h2 className="text-sm font-bold text-gray-900">GST & net revenue terms</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              per Quick_Money_GST_Revenue_Calculation_Logic.md
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                  <th className="px-4 py-2.5 font-semibold text-gray-600">Lender</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">AF flow</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">
                    QM PF share % of loan (incl. GST)
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-gray-600">
                    QM interest share % of loan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(gst.lenders || []).map((term, i) => (
                  <tr key={i} className="hover:bg-gray-50/60">
                    <td className="px-4 py-2 font-medium text-gray-800">{term.lender}</td>
                    <td className="px-4 py-2">
                      <select
                        disabled={!canEdit}
                        value={term.af_mode || "direct"}
                        onChange={(e) => updateGstLenderRow(i, "af_mode", e.target.value)}
                        className="px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none bg-white"
                      >
                        <option value="direct">
                          Collected by QuickMoney (invoice = AF paid)
                        </option>
                        <option value="via_lender">
                          Collected by lender, remits AF ÷ 1.18
                        </option>
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="15"
                        disabled={!canEdit}
                        value={term.pf_share_pct}
                        onChange={(e) =>
                          updateGstLenderRow(i, "pf_share_pct", Number(e.target.value))
                        }
                        className="w-24 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="5"
                        disabled={!canEdit}
                        value={term.interest_share_pct}
                        onChange={(e) =>
                          updateGstLenderRow(i, "interest_share_pct", Number(e.target.value))
                        }
                        className="w-24 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-gray-100 flex flex-wrap items-center gap-4 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <span>GST rate %:</span>
              <input
                type="number"
                step="0.1"
                disabled={!canEdit}
                value={gst.rate_pct ?? 18}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    gst: { ...(prev.gst || {}), rate_pct: Number(e.target.value) },
                  }))
                }
                className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
            <span className="text-gray-300">·</span>
            <div className="flex items-center gap-2">
              <span>Interest GST treatment:</span>
              <select
                disabled={!canEdit}
                value={gst.interest_classification || "TAXABLE_SERVICE"}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    gst: { ...(prev.gst || {}), interest_classification: e.target.value },
                  }))
                }
                className="px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none bg-white"
              >
                <option value="TAXABLE_SERVICE">Commission — taxable 18% (confirmed)</option>
                <option value="EXEMPT_VERIFIED">Exempt — verified by tax professional</option>
              </select>
            </div>
          </div>
        </section>

        {/* Costs */}
        <section className="card p-5 space-y-3">
          <h2 className="text-sm font-bold text-gray-900">Costs</h2>
          <div className="flex items-center gap-2 text-xs text-gray-700">
            <input
              type="checkbox"
              id="wa_cost"
              disabled={!canEdit}
              checked={Boolean(costs.include_whatsapp_cost)}
              onChange={(e) =>
                setRules((prev) => ({
                  ...prev,
                  costs: { ...(prev.costs || {}), include_whatsapp_cost: e.target.checked },
                }))
              }
              className="rounded text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor="wa_cost">
              Include WhatsApp campaign cost automatically from the SmartPing portal
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 pt-1">
            <div className="flex items-center gap-1.5">
              <span>Cost per signup ₹:</span>
              <input
                type="number"
                step="0.01"
                disabled={!canEdit}
                value={costs.per_signup ?? 0}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    costs: { ...(prev.costs || {}), per_signup: Number(e.target.value) },
                  }))
                }
                className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span>per AF payment ₹:</span>
              <input
                type="number"
                step="0.01"
                disabled={!canEdit}
                value={costs.per_af ?? 0}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    costs: { ...(prev.costs || {}), per_af: Number(e.target.value) },
                  }))
                }
                className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span>per disbursal ₹:</span>
              <input
                type="number"
                step="0.01"
                disabled={!canEdit}
                value={costs.per_disbursal ?? 0}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    costs: { ...(prev.costs || {}), per_disbursal: Number(e.target.value) },
                  }))
                }
                className="w-20 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span>overhead per month ₹:</span>
              <input
                type="number"
                disabled={!canEdit}
                value={costs.overhead_per_month ?? 0}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    costs: {
                      ...(prev.costs || {}),
                      overhead_per_month: Number(e.target.value),
                    },
                  }))
                }
                className="w-28 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
              />
            </div>
          </div>
        </section>

        {/* Save & History */}
        <section className="card p-5 space-y-4">
          <h2 className="text-sm font-bold text-gray-900">Save rules</h2>
          {canEdit ? (
            <div className="flex flex-wrap items-center gap-3">
              <input
                value={who}
                onChange={(e) => setWho(e.target.value)}
                placeholder="Your name"
                className="w-40 px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium outline-none focus:border-primary-500"
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note: what changed and why"
                className="flex-1 min-w-[240px] px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium outline-none focus:border-primary-500"
              />
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving…" : "Save rules"}</span>
              </button>
            </div>
          ) : (
            <p className="text-xs text-amber-700 font-medium">
              You have read-only access to commercial rules (dash.rules.edit required to change).
            </p>
          )}

          <div className="pt-2 border-t border-gray-100 text-xs text-gray-500 space-y-1">
            <p>
              Last saved:{" "}
              <b className="text-gray-700">{rules._saved_at || "never (defaults)"}</b>
            </p>
            <p className="truncate">
              History:{" "}
              {history.length > 0
                ? history
                    .slice(0, 6)
                    .map(
                      (h) =>
                        `${(h.saved_at || "").slice(0, 16).replace("T", " ")} ${h.saved_by || ""} ${h.note || ""}`.trim(),
                    )
                    .join(" · ")
                : "—"}
            </p>
          </div>
        </section>
      </div>

      {/* Datalists for autocompletion */}
      <datalist id="channels-list">
        {channelsList.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="lenders-list">
        {lendersList.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </div>
  );
}
