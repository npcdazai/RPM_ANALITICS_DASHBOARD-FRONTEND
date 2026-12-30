import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Briefcase, Clock, Download, FileSpreadsheet, HandCoins,
  PlusCircle, Upload, UserCheck, Users,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { fmtCompact, formatCurrency, formatIndian } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import { notifyError } from "@/lib/notify";
import KPICard from "@/components/common/KPICard";
import ClassTable from "@/features/rpm/components/ClassTable";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmCollAlloc, downloadRpmAllocTemplate,
  downloadRpmAllocUnmapped, uploadRpmAllocFile, assignRpmAllocSingle,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);

export default function RpmAllocPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.alloc.edit");
  const qc = useQueryClient();
  const fileRef = useRef(null);

  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const [grain, setGrain] = useState("monthly");
  const [busy, setBusy] = useState(false);

  // Quick assign form state
  const [loanNumbers, setLoanNumbers] = useState("");
  const [allocType, setAllocType] = useState("Self");
  const [agencyName, setAgencyName] = useState("");
  const [agentName, setAgentName] = useState("");
  const [note, setNote] = useState("");

  const allocQ = useRpmCollAlloc({
    date_from: filter.date_from,
    date_to: filter.date_to,
    lender: filter.lender,
    grain,
  });

  if (allocQ.isPending) return <LoadingSpinner />;
  if (allocQ.isError && !allocQ.data) return <ErrorState error={allocQ.error} onRetry={allocQ.refetch} />;

  const d = allocQ.data || {};
  const k = d.kpis || {};
  const byTeam = d.by_team || [];
  const byAgency = d.by_agency || [];
  const trend = d.trend || [];
  const allocations = d.allocations || [];
  const uploadLog = d.upload_log || [];

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadRpmAllocFile(fd, note);
      toast.success(`Applied ${res.rows_applied} of ${res.rows_total} allocations (batch ${res.batch_id})`);
      if (res.unknown_count > 0) {
        toast.error(`${res.unknown_count} loan_number values were not found in RapidMoney disbursed loans`);
      }
      qc.invalidateQueries({ queryKey: ["/rpm/collections/alloc"] });
    } catch (err) {
      notifyError(err, "Allocation upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!loanNumbers.trim()) return;
    setBusy(true);
    try {
      const res = await assignRpmAllocSingle({
        loan_numbers: loanNumbers,
        alloc_type: allocType,
        agency_name: agencyName,
        agent_name: agentName,
        note,
      });
      toast.success(`Updated ${res.rows_applied} case(s) · Batch ${res.batch_id}`);
      if (res.unknown_count > 0) {
        toast.error(`Unknown loan numbers skipped: ${res.unmapped_loan_numbers.join(", ")}`);
      }
      setLoanNumbers("");
      qc.invalidateQueries({ queryKey: ["/rpm/collections/alloc"] });
    } catch (err) {
      notifyError(err, "Failed to save allocation");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Collection Allocation</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Track internal vs external recovery agency assignments, recovery conversion, and resolution speed
          </p>
        </div>
        <LiveBadge lastUpdated={allocQ.lastUpdated} onRefresh={allocQ.refetch} />
      </div>

      <div className="space-y-2.5">
        {/* No Channel Partner control: allocation joins local tables that carry no partner. */}
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/collections/alloc"]} />
        <div className="bg-white border border-gray-200 rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => downloadRpmAllocTemplate().catch((err) => notifyError(err, "Download failed"))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 font-semibold text-gray-700"
          >
            <Download className="w-3.5 h-3.5" /> Sample template CSV
          </button>
          <button
            type="button"
            onClick={() => downloadRpmAllocUnmapped({ lender: filter.lender, min_dpd: 1 }).catch((err) => notifyError(err, "Download failed"))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 font-semibold text-amber-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Unallocated overdue CSV
          </button>
          {canEdit && (
            <>
              <input ref={fileRef} type="file" accept=".csv,.xlsx,.xlsm" onChange={handleUpload} className="hidden" />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" /> {busy ? "Uploading..." : "Upload CSV / XLSX"}
              </button>
            </>
          )}
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-gray-500 font-medium">Grain:</span>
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard
          label="Open due & overdue book"
          value={formatIndian(k.open_cases)}
          theme="blue"
          icon={Briefcase}
          subtitle={`${formatIndian(k.overdue_cases)} overdue · ${fmtCompact(k.open_outstanding)} outstanding`}
        />
        <KPICard
          label="Active allocations"
          value={formatIndian(k.allocated_active_cases)}
          theme="green"
          icon={UserCheck}
          subtitle={`Internal ${formatIndian(k.internal_cases)} · Agency ${formatIndian(k.agency_cases)}`}
        />
        <KPICard
          label="Unallocated open cases"
          value={formatIndian(k.unmapped_open_cases)}
          theme="amber"
          icon={Users}
          sub="Exportable to CSV with loan_number & DPD"
        />
        <KPICard
          label="Recovered on allocated"
          value={fmtCompact(k.allocated_recovered_amt)}
          theme="teal"
          icon={HandCoins}
          subtitle={`Recovery rate ${fmtPct(k.recovery_rate_pct)} across ${formatIndian(k.total_allocations_logged)} logged assignments`}
        />
        <KPICard
          label="Median resolution TAT"
          value={k.median_resolution_tat_days != null ? `${k.median_resolution_tat_days}d` : "—"}
          theme="green"
          icon={Clock}
          sub="Allocation valid_from to closure"
        />
      </div>

      {/* Quick Assign Form */}
      {canEdit && (
        <form onSubmit={handleAssign} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">
              Quick assign / unassign loan_number(s)
            </label>
            <input
              type="text"
              value={loanNumbers}
              onChange={(e) => setLoanNumbers(e.target.value)}
              placeholder="LNF2026009541, LN2026061476..."
              className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Type</label>
            <select value={allocType} onChange={(e) => setAllocType(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white">
              <option value="Self">Self (Internal)</option>
              <option value="Agency">Agency (External)</option>
              <option value="Unassign">Unassign</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Team / Agency</label>
            <input type="text" value={agencyName} onChange={(e) => setAgencyName(e.target.value)}
              placeholder="In-house Ops / Agency" className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs w-40" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Agent</label>
            <input type="text" value={agentName} onChange={(e) => setAgentName(e.target.value)}
              placeholder="Agent name" className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs w-32" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Note</label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note" className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs w-36" />
          </div>
          <button
            type="submit"
            disabled={busy || !loanNumbers.trim()}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Apply
          </button>
        </form>
      )}

      {/* Team & Trend Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Internal vs External Agency recovery" subtitle="EMI due vs recovered on allocated cases">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byTeam}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="team" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={moneyAxis} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
              <Legend itemSorter={null} />
              <Bar dataKey="emi_due" name="Allocated EMI Due" fill={RPM.applications} radius={[4, 4, 0, 0]} />
              <Bar dataKey="recovered_amt" name="Recovered" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={`Allocation volume over time (${grain})`} subtitle="Internal vs External assignments created by valid_from">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={trend}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="period" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend itemSorter={null} />
              <Bar dataKey="self_cases" name="Internal (Self)" stackId="c" fill={RPM.disbursals} />
              <Bar dataKey="agency_cases" name="Agency" stackId="c" fill={RPM.amount} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Gap batch 6: internal vs agency as a table, with resolution % and
          collected % of allocated (Total row = ratios of the sums). */}
      <ClassTable title="Internal vs agency"
        subtitle="Allocated cases: resolved (closed) share, and collected against the EMI due at allocation"
        columns={[
          { key: "team", label: "Team", fmt: "text" },
          { key: "cases", label: "Cases", fmt: "int" },
          { key: "closed_cases", label: "Resolved", fmt: "int", pctOf: "cases", pctLabel: "Resolution %" },
          { key: "open_cases", label: "Open", fmt: "int" },
          { key: "emi_due", label: "EMI due", fmt: "amt", group: "Money" },
          { key: "recovered_amt", label: "Collected", fmt: "amt", group: "Money", pctOf: "emi_due", pctLabel: "Collected % of allocated" },
          { key: "outstanding_amt", label: "Outstanding", fmt: "amt", group: "Money" },
          { key: "median_tat_days", label: "Median TAT (days)", fmt: "dec", total: "none" },
        ]}
        rows={byTeam} rowKey={(r) => r.team} loading={allocQ.isPending} error={allocQ.error}
        filename="rpm_alloc_internal_vs_agency.xlsx" />

      {/* Team & Agency Leaderboard */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto space-y-4">
        <SectionHeader icon={Users} title="Team, agency & agent performance" />
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Type</th>
              <th className="py-2 px-3 text-left">Agency / Team</th>
              <th className="py-2 px-3 text-left">Agent</th>
              <th className="py-2 px-2">Cases</th>
              <th className="py-2 px-2">Open</th>
              <th className="py-2 px-2">Closed</th>
              <th className="py-2 px-2">EMI Due</th>
              <th className="py-2 px-2">Outstanding</th>
              <th className="py-2 px-2">Recovered</th>
              <th className="py-2 px-2">Recovery %</th>
              <th className="py-2 px-2">Median TAT</th>
            </tr>
          </thead>
          <tbody>
            {byAgency.map((r, i) => (
              <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2 px-3 text-left font-semibold">{r.alloc_type}</td>
                <td className="py-2 px-3 text-left">{r.agency_name}</td>
                <td className="py-2 px-3 text-left text-gray-600">{r.agent_name}</td>
                <td className="py-2 px-2">{formatIndian(r.cases)}</td>
                <td className="py-2 px-2 text-amber-700">{formatIndian(r.open_cases)}</td>
                <td className="py-2 px-2 text-emerald-700">{formatIndian(r.closed_cases)}</td>
                <td className="py-2 px-2">{formatCurrency(r.emi_due)}</td>
                <td className="py-2 px-2">{formatCurrency(r.outstanding_amt)}</td>
                <td className="py-2 px-2 font-semibold text-primary-700">{formatCurrency(r.recovered_amt)}</td>
                <td className="py-2 px-2">{fmtPct(r.recovery_pct)}</td>
                <td className="py-2 px-2">{r.median_tat_days != null ? `${r.median_tat_days}d` : "—"}</td>
              </tr>
            ))}
            {!byAgency.length && (
              <tr>
                <td colSpan={11} className="py-8 text-center text-gray-400">
                  No allocations uploaded yet. Download the Unallocated CSV above or use Quick Assign to map cases.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Recent Allocations & Upload History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
          <h3 className="text-sm font-bold text-gray-800 mb-3">Recent allocation records</h3>
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-2 px-2 text-left">Loan #</th>
                <th className="py-2 px-2 text-left">Type / Assignee</th>
                <th className="py-2 px-2 text-left">Status</th>
                <th className="py-2 px-2">DPD</th>
                <th className="py-2 px-2">Outstanding</th>
                <th className="py-2 px-2">Valid From–To</th>
              </tr>
            </thead>
            <tbody>
              {allocations.map((a) => (
                <tr key={a.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-1.5 px-2 text-left font-mono font-semibold">{a.loan_number}</td>
                  <td className="py-1.5 px-2 text-left">
                    <b>{a.alloc_type}</b> {a.agency_name ? `· ${a.agency_name}` : ""} {a.agent_name ? `(${a.agent_name})` : ""}
                  </td>
                  <td className="py-1.5 px-2 text-left">{a.loan_status}</td>
                  <td className="py-1.5 px-2">{a.dpd}</td>
                  <td className="py-1.5 px-2">{formatCurrency(a.outstanding_amount)}</td>
                  <td className="py-1.5 px-2 text-gray-500">{a.valid_from} → {a.valid_to || "Active"}</td>
                </tr>
              ))}
              {!allocations.length && (
                <tr><td colSpan={6} className="py-6 text-center text-gray-400">No allocation history yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
          <h3 className="text-sm font-bold text-gray-800 mb-3">Upload log</h3>
          <div className="space-y-2.5">
            {uploadLog.map((u) => (
              <div key={u.batch_id} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>{u.filename}</span>
                  <span>{u.rows_applied}/{u.rows_total}</span>
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  By {u.uploaded_by} · {u.uploaded_at}
                </div>
              </div>
            ))}
            {!uploadLog.length && <p className="text-xs text-gray-400 py-4 text-center">No uploads recorded yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
