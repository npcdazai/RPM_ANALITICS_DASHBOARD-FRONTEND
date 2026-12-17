import { useState } from "react";
import {
  AlertOctagon, AlertTriangle, ChevronLeft, ChevronRight, Download,
  HandCoins, Landmark, Search, ShieldAlert, TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { fmtCompact, formatCurrency, formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmFilters, useRpmCollNpa, useRpmCollNpaAccounts } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);

const ALLOC_BADGE = {
  Self: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Agency: "bg-amber-50 text-amber-700 border-amber-200",
  Unallocated: "bg-gray-100 text-gray-500 border-gray-200",
};

export default function RpmNpaPage() {
  const { range, setRange, reset, lender, setLender, filter } = useRpmFilter();
  const filtersQ = useRpmFilters();
  const [npaDays, setNpaDays] = useState(90);
  const [grain, setGrain] = useState("monthly");
  const [statusFilter, setStatusFilter] = useState("open");
  const [searchInput, setSearchInput] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [page, setPage] = useState(1);

  const npaQ = useRpmCollNpa({
    date_from: filter.date_from,
    date_to: filter.date_to,
    lender: filter.lender,
    npa_days: npaDays,
    grain,
  });

  const accQ = useRpmCollNpaAccounts({
    lender: filter.lender,
    npa_days: npaDays,
    status_filter: statusFilter,
    q: searchQ || undefined,
    page,
    page_size: 25,
  });

  if (npaQ.isPending) return <LoadingSpinner />;
  if (npaQ.isError && !npaQ.data) return <ErrorState error={npaQ.error} onRetry={npaQ.refetch} />;

  const d = npaQ.data || {};
  const s = d.summary || {};
  const trend = d.trend || [];
  const byLender = d.by_lender || [];
  const dpdDist = d.dpd_distribution || [];
  const acc = accQ.data || {};
  const accRows = acc.rows || [];
  const totalPages = Math.max(1, Math.ceil((acc.total || 0) / (acc.page_size || 25)));

  const submitSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQ(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">NPA Monitoring &amp; Recovery</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Loans crossing the {npaDays}+ DPD NPA threshold, lender exposure, pipeline turning NPA soon, and recoveries
          </p>
        </div>
        <LiveBadge lastUpdated={npaQ.lastUpdated} onRefresh={() => { npaQ.refetch(); accQ.refetch(); }} />
      </div>

      {/* Filters + Threshold / Grain Controls */}
      <div className="space-y-2.5">
        <RpmFilterBar reset={reset}
          range={range}
          setRange={setRange}
          lender={lender}
          setLender={setLender}
          lenders={filtersQ.data?.lenders || []}
        />
        <div className="bg-white border border-gray-200 rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-gray-500 font-medium">NPA threshold:</span>
            {[60, 75, 90, 120].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => { setNpaDays(n); setPage(1); }}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  npaDays === n ? "bg-red-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {n}+ DPD
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-gray-500 font-medium">Trend grain:</span>
            {[["daily", "Daily"], ["monthly", "Monthly"], ["yearly", "Yearly"]].map(([g, l]) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrain(g)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  grain === g ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Headline KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard
          label={`Current NPA stock (${npaDays}+ DPD)`}
          value={fmtCompact(s.current_npa_outstanding)}
          theme="red"
          icon={AlertOctagon}
          sub={`${formatIndian(s.current_npa_loans)} loans · ${fmtPct(s.npa_share_of_open_book_pct)} of open book (${fmtCompact(s.open_book_outstanding)})`}
        />
        <KPICard
          label="NPA principal vs unpaid EMI"
          value={fmtCompact(s.current_npa_principal)}
          theme="amber"
          icon={Landmark}
          sub={`Unpaid EMI ${fmtCompact(s.current_npa_emi_unpaid)} + ${fmtCompact(s.current_npa_charges)} charges`}
        />
        <KPICard
          label="New NPA in period"
          value={fmtCompact(s.new_npa_in_window_emi)}
          theme="red"
          icon={AlertTriangle}
          sub={`${formatIndian(s.new_npa_in_window_loans)} loans crossed ${npaDays} DPD in window`}
        />
        <KPICard
          label="Recovered after NPA"
          value={fmtCompact(s.recovery_in_window_amt)}
          theme="green"
          icon={HandCoins}
          sub={`In window · All-time post-NPA recovery ${fmtCompact(s.total_npa_recovered_amt)} (${formatIndian(s.ever_npa_loans)} ever-NPA)`}
        />
        <KPICard
          label="Turning NPA next 30d"
          value={fmtCompact(s.turning_npa_30d_amt)}
          theme="blue"
          icon={ShieldAlert}
          sub={`${formatIndian(s.turning_npa_30d_loans)} loans (${npaDays - 30}–${npaDays - 1} DPD) · ${formatIndian(s.turning_npa_7d_loans)} in 7d (${fmtCompact(s.turning_npa_7d_amt)})`}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <ChartCard title={`NPA inflows, recoveries & cumulative exposure (${grain})`} subtitle={`Based on due_date + ${npaDays} days in IST`}>
            <ResponsiveContainer width="100%" height={290}>
              <ComposedChart data={trend}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="period" {...AXIS} />
                <YAxis yAxisId="flow" {...AXIS} tickFormatter={(v) => fmtCompact(v)} />
                <YAxis yAxisId="cum" orientation="right" {...AXIS} tickFormatter={(v) => fmtCompact(v)} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
                <Legend />
                <Bar yAxisId="flow" dataKey="new_npa_emi" name="New NPA EMI" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
                <Bar yAxisId="flow" dataKey="recovered_amt" name="Post-NPA Recovery" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
                <Line yAxisId="cum" type="monotone" dataKey="cumulative_npa_emi" name="Cumulative Net NPA EMI" stroke={RPM.amount} strokeWidth={2.5} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <ChartCard title="NPA DPD ageing split" subtitle="Current open NPA loans by severity">
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={dpdDist}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="bucket" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={(v) => fmtCompact(v)} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
              <Bar dataKey="outstanding_amt" name="Outstanding" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* By Lender Table */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <SectionHeader icon={TrendingUp} title={`NPA exposure & recovery by lender (${npaDays}+ DPD)`} />
        <table className="w-full text-xs text-right border-collapse mt-2">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Lender</th>
              <th className="py-2 px-2">Current NPA Loans</th>
              <th className="py-2 px-2">Ever NPA Loans</th>
              <th className="py-2 px-2">Principal at Risk</th>
              <th className="py-2 px-2">Unpaid EMI</th>
              <th className="py-2 px-2">Accrued Charges</th>
              <th className="py-2 px-2">Total Outstanding</th>
              <th className="py-2 px-2">Recovered Post-NPA</th>
              <th className="py-2 px-2">Recovery %</th>
            </tr>
          </thead>
          <tbody>
            {byLender.map((l) => (
              <tr key={l.lender} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2 px-3 text-left font-semibold">{l.lender}</td>
                <td className="py-2 px-2">{formatIndian(l.npa_loans)}</td>
                <td className="py-2 px-2 text-gray-500">{formatIndian(l.ever_npa_loans)}</td>
                <td className="py-2 px-2">{formatCurrency(l.principal)}</td>
                <td className="py-2 px-2">{formatCurrency(l.emi_unpaid)}</td>
                <td className="py-2 px-2 text-gray-500">{formatCurrency(l.charges)}</td>
                <td className="py-2 px-2 text-red-700 font-bold">{formatCurrency(l.outstanding_amt)}</td>
                <td className="py-2 px-2 text-emerald-700 font-semibold">{formatCurrency(l.recovered_total)}</td>
                <td className="py-2 px-2">{fmtPct(l.recovery_rate_pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Zero-PII NPA Accounts Table */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-800">NPA accounts register (zero borrower PII)</h3>
            <p className="text-xs text-gray-500">
              Identified strictly by loan_number &amp; customer_id, joined live with Collection Allocation assignments
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              ["open", "Open NPA"],
              ["turning_soon", "Turning NPA (30d)"],
              ["recovered", "Recovered Post-NPA"],
              ["all", "All Ever-NPA"],
            ].map(([st, lbl]) => (
              <button
                key={st}
                type="button"
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  statusFilter === st ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {lbl}
              </button>
            ))}
            <form onSubmit={submitSearch} className="flex items-center gap-1 border border-gray-200 rounded-lg px-2 py-1 bg-white">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Loan # or Customer ID..."
                className="text-xs outline-none w-40"
              />
            </form>
          </div>
        </div>

        {accQ.isPending ? <LoadingSpinner /> : (
          <>
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                  <th className="py-2 px-2 text-left">Loan #</th>
                  <th className="py-2 px-2 text-left">Customer ID</th>
                  <th className="py-2 px-2 text-left">Lender</th>
                  <th className="py-2 px-2">Due date</th>
                  <th className="py-2 px-2">DPD</th>
                  <th className="py-2 px-2">EMI</th>
                  <th className="py-2 px-2">Repaid</th>
                  <th className="py-2 px-2">Charges</th>
                  <th className="py-2 px-2">Outstanding</th>
                  <th className="py-2 px-2 text-left">Allocation</th>
                </tr>
              </thead>
              <tbody>
                {accRows.map((r) => (
                  <tr key={r.loan_number} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2 px-2 text-left font-mono font-semibold text-gray-800">{r.loan_number}</td>
                    <td className="py-2 px-2 text-left font-mono text-gray-500">{r.customer_id}</td>
                    <td className="py-2 px-2 text-left">{r.lender_name}</td>
                    <td className="py-2 px-2">{r.due_date}</td>
                    <td className="py-2 px-2 font-bold text-red-700">{r.dpd}</td>
                    <td className="py-2 px-2">{formatCurrency(r.emi_amount)}</td>
                    <td className="py-2 px-2 text-emerald-700">{formatCurrency(r.total_repaid)}</td>
                    <td className="py-2 px-2 text-gray-500">{formatCurrency(r.charges_total)}</td>
                    <td className="py-2 px-2 font-bold">{formatCurrency(r.outstanding_amount)}</td>
                    <td className="py-2 px-2 text-left">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${ALLOC_BADGE[r.alloc_type] || ALLOC_BADGE.Unallocated}`}>
                        {r.alloc_type === "Unallocated" ? "Unallocated" : `${r.alloc_type}${r.agency_name ? `: ${r.agency_name}` : ""}`}
                      </span>
                    </td>
                  </tr>
                ))}
                {!accRows.length && (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-gray-400">No matching accounts in this view.</td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="flex items-center justify-between text-xs text-gray-500 pt-2">
              <span>Showing page {page} of {totalPages} ({formatIndian(acc.total || 0)} accounts)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
