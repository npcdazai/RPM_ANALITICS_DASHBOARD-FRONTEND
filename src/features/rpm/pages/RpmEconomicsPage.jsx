import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  IndianRupee, Landmark, Plus, Receipt, Scale, Trash2, TrendingUp, Wallet,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from "recharts";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { fmtCompact, formatCurrency, formatIndian } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import { notifyError } from "@/lib/notify";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmEconomics, addRpmExpense, deleteRpmExpense,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);

/* Bridge lines from the summary: gross revenue -> GST -> net revenue -> costs -> contribution. */
function bridgeRows(s) {
  if (s.total_gross_revenue == null) return [];
  const neg = (v) => (v == null ? null : -Math.abs(v));
  return [
    { line: "AF net revenue", amount: s.af_net_revenue },
    { line: "Processing fee net revenue", amount: s.pf_net_revenue },
    { line: "Interest net revenue", amount: s.int_net_revenue },
    { line: "Charges net revenue", amount: s.charges_net_revenue },
    { line: "= Net revenue (ex-GST)", amount: s.total_net_revenue },
    { line: "(GST on gross revenue, already excluded)", amount: s.total_gst },
    { line: "− Partner AF share", amount: neg(s.partner_payouts) },
    { line: "− Variable costs", amount: neg(s.variable_costs) },
    { line: "− Manual expenses", amount: neg(s.manual_expenses) },
    { line: "− Prorated overhead", amount: neg(s.prorated_overhead) },
    { line: "= Net contribution", amount: s.net_contribution },
  ].filter((r) => r.amount != null);
}

export default function RpmEconomicsPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.expenses.edit");
  const qc = useQueryClient();

  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const q = useRpmEconomics({ date_from: filter.dateFrom || undefined, date_to: filter.dateTo || undefined, lender: filter.lender || undefined });

  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState("Marketing / Acquisition");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  if (q.isPending) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const s = d.summary || {};
  const aw = d.af_window && typeof d.af_window === "object" ? d.af_window : null;
  const gstRows = d.gst_by_lender || [];
  const chgRows = d.charges_by_lender || [];
  const daily = d.daily_series || [];
  const expenses = d.expenses || [];
  const categories = d.expense_categories || [];

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    setBusy(true);
    try {
      await addRpmExpense({ day, category, description, amount: Number(amount) });
      toast.success("Expense added");
      setDescription("");
      setAmount("");
      qc.invalidateQueries({ queryKey: ["/rpm/money/economics"] });
    } catch (err) {
      notifyError(err, "Failed to add expense");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteRpmExpense(id);
      toast.success("Expense deleted");
      qc.invalidateQueries({ queryKey: ["/rpm/money/economics"] });
    } catch (err) {
      notifyError(err, "Failed to delete expense");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Revenue &amp; Expenses</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            How Assessment Fees, Lender PF/Interest Commissions, and Overdue Charges convert to Net Contribution (Commercial Rules v{d.rules_version || 1})
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* No Channel Partner control: unit economics includes hand-entered expenses that carry no partner. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/money/economics"]} />

      {/* Headline P&L KPIs */}
      <div className="kpi-grid kpi-grid--thirds">
        <KPICard
          label="Net revenue (ex-GST)"
          value={fmtCompact(s.total_net_revenue)}
          theme="green"
          icon={IndianRupee}
          subtitle={`Gross ${fmtCompact(s.total_gross_revenue)} − ${d.gst_rate_pct}% GST (${fmtCompact(s.total_gst)})`}
        />
        <KPICard
          label="AF net revenue"
          value={fmtCompact(s.af_net_revenue)}
          theme="teal"
          icon={Receipt}
          subtitle={`${formatIndian(s.af_payments)} paid (${fmtCompact(s.af_customer_paid)} customer cash)`}
        />
        <KPICard
          label="PF + Interest net rev"
          value={fmtCompact((s.pf_net_revenue || 0) + (s.int_net_revenue || 0))}
          theme="blue"
          icon={TrendingUp}
          subtitle={`${formatIndian(s.disbursed_loans)} loans · ${fmtCompact(s.principal_disbursed)} principal (Actual PF ${fmtCompact(s.actual_processing_fee)})`}
        />
        <KPICard
          label={`GST (${d.gst_rate_pct ?? 18}%)`}
          value={fmtCompact(s.total_gst)}
          theme="purple"
          icon={Landmark}
          subtitle={`on ${fmtCompact(s.total_gross_revenue)} gross revenue`}
        />
        <KPICard
          label="Total costs & payouts"
          value={fmtCompact(s.total_costs)}
          theme="amber"
          icon={Wallet}
          subtitle={`Partner AF ${fmtCompact(s.partner_payouts)} · Manual OpEx ${fmtCompact(s.manual_expenses)} · Overhead ${fmtCompact(s.prorated_overhead)}`}
        />
        <KPICard
          label="Net contribution"
          value={fmtCompact(s.net_contribution)}
          theme={(s.net_contribution || 0) >= 0 ? "green" : "red"}
          icon={Scale}
          subtitle={`Margin ${fmtPct(s.contribution_margin_pct)} · Charges net rev ${fmtCompact(s.charges_net_revenue)}`}
        />
      </div>

      {/* Daily Revenue & Contribution Chart */}
      <ChartCard title="Daily revenue, partner payouts & contribution" subtitle={`${d.from} to ${d.to} IST`}>
        <ResponsiveContainer width="100%" height={290}>
          <ComposedChart data={daily}>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="date" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={moneyAxis} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
            <Legend itemSorter={null} />
            <Bar dataKey="af_gross" name="AF Gross" stackId="rev" fill={RPM.applications} />
            <Bar dataKey="commission_gross" name="Commission Gross" stackId="rev" fill={RPM.disbursals} />
            <Bar dataKey="charges_gross" name="Charges Share" stackId="rev" fill={RPM.amount} radius={[4, 4, 0, 0]} />
            <Line type="monotone" dataKey="contribution" name="Net Contribution" stroke="#0F172A" strokeWidth={2.5} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Revenue -> contribution bridge (from the summary the endpoint returns) */}
      <ClassTable title="From revenue to contribution" subtitle="Every line from the period summary; the last line is what we keep"
        totalRow={false}
        columns={[
          { key: "line", label: "Line", fmt: "text" },
          { key: "amount", label: "Amount", fmt: "amt" },
        ]}
        rows={bridgeRows(s)} rowKey={(r) => r.line} loading={q.isPending} error={q.error}
        filename="rpm_economics_bridge.xlsx" />

      {aw && (
        <div className="rounded-2xl border border-primary-100 bg-primary-50/60 px-4 py-3 text-sm text-primary-900">
          <strong>Partner AF share, window rule {aw.applied ? "applied" : "not applied"}</strong>
          {aw.windows_days?.length ? ` (${aw.windows_days.join(" / ")} days from the lead)` : ""}:{" "}
          {fmtCompact(aw.partner_share)} owed, against {fmtCompact(aw.partner_share_without_window)} without the window.
          {" "}{fmtCompact(aw.af_outside_window)} of partner-sourced AF was paid outside the window and earns no share.
        </div>
      )}

      {(d.af_price_tiers || []).length > 0 && (
        <ClassTable title="AF price tiers" subtitle="Assessment fees paid, by the price paid"
          columns={[
            { key: "price", label: "Price (₹)", fmt: "amt", total: "none" },
            { key: "count", label: "Payments", fmt: "int", share: true },
            { key: "value", label: "Amount", fmt: "amt", share: true },
          ]}
          rows={(d.af_price_tiers || []).map((t) => ({ ...t, value: (t.price || 0) * (t.count || 0) }))}
          rowKey={(r) => String(r.price)} filename="rpm_af_price_tiers.xlsx" />
      )}

      {/* GST & Net Revenue by Lender */}
      <SectionHeader icon={IndianRupee} title={`Revenue & GST breakdown by lender (${d.gst_rate_pct}% GST)`} />
      <ClassTable title="By lender"
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "af_mode", label: "AF Mode", fmt: "text" },
          { key: "af_n", label: "AF Count", fmt: "int", group: "Assessment fee" },
          { key: "af_customer", label: "Customer AF", fmt: "amt", group: "Assessment fee" },
          { key: "af_rev", label: "AF Net Rev", fmt: "amt", group: "Assessment fee" },
          { key: "loans", label: "Loans", fmt: "int", group: "Loans" },
          { key: "loan_amt", label: "Principal", fmt: "amt", group: "Loans" },
          { key: "pf_rev", label: "PF Net Rev", fmt: "amt", group: "Loans" },
          { key: "int_rev", label: "Interest Net Rev", fmt: "amt", group: "Loans" },
          { key: "gst", label: "GST", fmt: "amt", group: "Net" },
          { key: "net_rev", label: "Net Revenue", fmt: "amt", group: "Net",
            render: (r) => <span className="font-bold text-primary-700">{formatCurrency(r.net_rev)}</span> },
        ]}
        rows={gstRows} rowKey={(r) => r.lender} loading={q.isPending} error={q.error} />

      {/* Overdue Bounce & Penal Charges Collected */}
      <SectionHeader icon={Receipt} title="Overdue bounce & penal charges collected (split per Commercial Rules)" />
      <ClassTable title="Charges by lender"
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "loans", label: "Loans w/ Charges", fmt: "int", group: "Collected" },
          { key: "bounce", label: "Bounce Collected", fmt: "amt", group: "Collected" },
          { key: "penal", label: "Penal Collected", fmt: "amt", group: "Collected" },
          { key: "collected", label: "Total Charges", fmt: "amt", group: "Collected" },
          { key: "lender_share", label: "Lender Share", fmt: "amt", group: "Split" },
          { key: "rpm_gross", label: "RapidMoney Gross", fmt: "amt", group: "Split" },
          { key: "rpm_gst", label: "GST", fmt: "amt", group: "Split" },
          { key: "rpm_rev", label: "RapidMoney Net Rev", fmt: "amt", group: "Split",
            render: (c) => <span className="font-bold text-primary-700">{formatCurrency(c.rpm_rev)}</span> },
        ]}
        rows={chgRows} rowKey={(c) => c.lender} loading={q.isPending} error={q.error}
        empty="No overdue charges collected in the selected range." />

      {/* Manual Expenses Ledger */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-4">
        <SectionHeader icon={Wallet} title="Operational & marketing expenses register" />

        {canEdit && (
          <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3 bg-gray-50/80 p-3 rounded-xl border border-gray-200">
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Date</label>
              <input type="date" value={day} onChange={(e) => setDay(e.target.value)}
                className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white" required />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white font-medium">
                <option value="Marketing / Acquisition">Marketing / Acquisition</option>
                <option value="KYC / Bureau APIs">KYC / Bureau APIs</option>
                <option value="Collections Agency">Collections Agency</option>
                <option value="Messaging / SMS / WhatsApp">Messaging / SMS / WhatsApp</option>
                <option value="Tech / Cloud Infrastructure">Tech / Cloud Infrastructure</option>
                <option value="Payroll / Ops Overhead">Payroll / Ops Overhead</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Description</label>
              <input type="text" value={description} onChange={(e) => setDescription(e.target.value)}
                placeholder="Campaign / vendor invoice note..." className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Amount (₹)</label>
              <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00" className="w-32 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white text-right" required />
            </div>
            <button type="submit" disabled={busy || !amount}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-50">
              <Plus className="w-3.5 h-3.5" /> Add expense
            </button>
          </form>
        )}

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <span key={c.category} className="px-3 py-1 rounded-full bg-gray-100 text-xs font-medium text-gray-700">
                {c.category}: <b>{formatCurrency(c.amount)}</b>
              </span>
            ))}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3 text-right">Amount</th>
                <th className="py-2 px-3">Added by</th>
                {canEdit && <th className="py-2 px-3 w-10"></th>}
              </tr>
            </thead>
            <tbody>
              {expenses.map((ex) => (
                <tr key={ex.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2 px-3 font-medium">{ex.day}</td>
                  <td className="py-2 px-3">{ex.category}</td>
                  <td className="py-2 px-3 text-gray-600">{ex.description || "—"}</td>
                  <td className="py-2 px-3 text-right font-semibold">{formatCurrency(ex.amount)}</td>
                  <td className="py-2 px-3 text-gray-500">{ex.created_by}</td>
                  {canEdit && (
                    <td className="py-2 px-3 text-right">
                      <button type="button" onClick={() => handleDelete(ex.id)}
                        className="text-gray-400 hover:text-red-600 p-1" title="Delete expense">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {!expenses.length && (
                <tr><td colSpan={canEdit ? 6 : 5} className="py-6 text-center text-gray-400">No manual expenses recorded in {d.from}–{d.to}.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
