import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Target, TrendingUp, Banknote, IndianRupee, Activity, ChevronRight,
  Download, Upload, Trash2, Save, Calendar, Building2,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, fmtCompact, formatCurrency } from "@/lib/format";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { buildSegments, CUSTOMER_TYPES, segmentGrid, segmentTotals } from "@/features/intel/lib/segments";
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
  useRpmFilters, useRpmPerfTarget, saveRpmTargetInputs,
  downloadRpmTargetTemplate, uploadRpmTargetFile, clearRpmTargets,
} from "@/features/rpm/api";

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const fmtAuto = (v, fmt) => {
  if (v == null) return "—";
  if (fmt === "inr") return formatCurrency(v);
  if (fmt === "pct") return `${Number(v).toFixed(2)}%`;
  return formatIndian(Math.round(Number(v)));
};

const STATUS_BADGE = {
  met: "bg-green-50 text-green-700",
  short: "bg-red-50 text-red-700",
  running: "bg-amber-50 text-amber-700",
  upcoming: "bg-gray-100 text-gray-500",
  no_target: "bg-gray-100 text-gray-500",
};

const box = "flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm";
const input = "text-sm font-semibold text-gray-700 border-none outline-none bg-transparent";
const btn = "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50";
const btnPrimary = `${btn} bg-primary-600 text-white hover:bg-primary-700`;
const btnGhost = `${btn} bg-gray-100 text-gray-600 hover:bg-gray-200`;

export default function RpmTargetPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef(null);

  const [month, setMonth] = useState(thisMonth);
  const [lender, setLender] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");

  const filters = useRpmFilters();
  const targetQ = useRpmPerfTarget({ month, lender });
  const d = targetQ.data || {};
  const lenders = filters.data?.lenders || [];
  const canEdit = hasPermission(user, "dash.targets.edit");

  const saved = d.month === month ? (d.target_inputs || {}) : {};
  const savedSegs = d.month === month ? (d.target_segments || []) : [];

  const [form, setForm] = useState({});
  const [grid, setGrid] = useState({});
  const [openTargets, setOpenTargets] = useState(false);

  useEffect(() => {
    setForm({
      disb_amount: saved.disb_amount ?? "",
      ats: saved.ats ?? "",
      af_to_disb_pct: saved.af_to_disb_pct ?? "",
      signup_to_af_pct: saved.signup_to_af_pct ?? "",
      coll_amount: saved.coll_amount ?? "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, d.month, JSON.stringify(saved)]);

  useEffect(() => {
    setGrid(segmentGrid(lenders, savedSegs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, d.month, JSON.stringify(savedSegs), lenders.join("|")]);

  useEffect(() => {
    if (targetQ.data && (!d.has_target || d.target_default)) {
      setOpenTargets(true);
    }
  }, [month, d.has_target, d.target_default, targetQ.data]);

  const runWrite = async (fn, okMsg) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(typeof okMsg === "function" ? okMsg(res) : okMsg);
      await qc.invalidateQueries({ queryKey: ["/rpm/performance/target"] });
      return res;
    } catch (err) {
      notifyError(err);
      return null;
    } finally {
      setBusy(false);
    }
  };

  if (targetQ.isPending && !targetQ.data) return <LoadingSpinner />;
  if (targetQ.isError && !targetQ.data)
    return <ErrorState error={targetQ.error} onRetry={targetQ.refetch} />;

  const k = d.kpis || {};
  const overall = d.overall || [];
  const days = d.days || [];
  const chart = d.chart || [];
  const segments = d.segments || [];
  const byLender = d.by_lender || [];
  const bySource = d.by_source || [];
  const segsBuilt = buildSegments(grid);
  const segTot = segmentTotals(segsBuilt);
  const hasTarget = Boolean(d.has_target);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Target vs Actual Performance</h1>
          <p className="text-sm text-gray-500 mt-1">
            How much of the month&apos;s target is achieved — overall and day by day
          </p>
        </div>
        <LiveBadge lastUpdated={targetQ.lastUpdated} onRefresh={targetQ.refetch} />
      </div>

      {/* Filters & Target Editor */}
      <div className="flex flex-wrap items-center gap-2">
        <div className={box}>
          <span className="text-xs text-gray-500 font-medium">Month</span>
          <input
            type="month"
            className={input}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
        <select
          value={lender}
          onChange={(e) => setLender(e.target.value)}
          className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
        >
          <option value="">All lenders</option>
          {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      {d.target_default && (
        <div className="px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-800">
          <strong>Default target shown.</strong> No target is saved for {d.month_label}, so {d.target_default.label}&apos;s
          target is prefilled below. {canEdit ? "Check or update the values and click Save target." : ""}
        </div>
      )}

      {!hasTarget && (
        <div className="px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-800">
          <strong>No RapidMoney target saved for {d.month_label} yet.</strong> Actual MTD performance is shown below.
          Enter your monthly targets (or upload a day-wise CSV/XLSX) in the panel below to track pace and attainment.
        </div>
      )}

      <details
        className="group"
        open={openTargets}
        onToggle={(e) => setOpenTargets(e.currentTarget.open)}
      >
        <summary className="cursor-pointer select-none text-xs font-semibold text-gray-700 px-3 py-2 rounded-xl bg-white border border-gray-200 shadow-sm inline-flex items-center gap-2">
          <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
          Monthly targets — {d.month_label || month}
          <span className="font-normal text-gray-500">
            {form.disb_amount ? `· target ${formatCurrency(form.disb_amount)}` : "· not set"}
          </span>
        </summary>

        <div className="mt-3 card p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              ["disb_amount", "Target ₹", "w-32", undefined],
              ["ats", "ATS ₹", "w-24", undefined],
              ["af_to_disb_pct", "AF→disb %", "w-20", "0.01"],
              ["signup_to_af_pct", "Started→AF %", "w-20", "0.01"],
              ["coll_amount", "Collection ₹", "w-28", undefined],
            ].map(([key, label, w, step]) => (
              <div key={key} className={box}>
                <span className="text-xs text-gray-500 font-medium whitespace-nowrap">{label}</span>
                <input
                  type="number"
                  step={step}
                  className={`${input} ${w}`}
                  disabled={!canEdit}
                  value={form[key] ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                />
              </div>
            ))}
            {canEdit && (
              <button
                type="button"
                className={btnPrimary}
                disabled={busy}
                onClick={() => {
                  const payload = { month, note: `target ${month}` };
                  for (const [k2, v] of Object.entries(form)) {
                    if (v !== "" && v != null) payload[k2] = Number(v);
                  }
                  payload.segments = segsBuilt;
                  runWrite(() => saveRpmTargetInputs(payload), "Monthly target saved");
                }}
              >
                <Save className="w-3.5 h-3.5" /> Save target
              </button>
            )}
          </div>

          {Object.keys(grid).length > 0 && (
            <div className="overflow-x-auto">
              <p className="text-xs font-semibold text-gray-600 mb-1.5">
                Lender × fresh / repeat targets (optional — when set, overall disbursal ₹ and ATS sum from these rows)
              </p>
              <table className="text-xs border-collapse">
                <thead>
                  <tr className="text-gray-500">
                    <th className="px-2 py-1 text-left">Lender</th>
                    <th className="px-2 py-1 text-left">Customer</th>
                    <th className="px-2 py-1 text-left">Disbursals</th>
                    <th className="px-2 py-1 text-left">Amount ₹</th>
                    <th className="px-2 py-1 text-left">AF payments</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(grid).map((key) => {
                    const [lName, ctype] = key.split("|");
                    return (
                      <tr key={key}>
                        <td className="px-2 py-1 font-medium text-gray-700">{lName.split(" ")[0]}</td>
                        <td className="px-2 py-1 text-gray-600">{ctype === CUSTOMER_TYPES[0] ? "Fresh" : "Repeat"}</td>
                        {["disb_count", "disb_amount", "af"].map((m) => (
                          <td key={m} className="px-2 py-1">
                            <input
                              type="number"
                              min="0"
                              disabled={!canEdit}
                              value={grid[key][m] ?? ""}
                              onChange={(e) => setGrid((g) => ({
                                ...g,
                                [key]: { ...g[key], [m]: e.target.value },
                              }))}
                              className="w-24 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                  {segsBuilt.length > 0 && (
                    <tr className="font-semibold text-gray-700 border-t border-gray-200">
                      <td className="px-2 py-1.5" colSpan={2}>Total (overall target)</td>
                      <td className="px-2 py-1.5">{formatIndian(segTot.count)}</td>
                      <td className="px-2 py-1.5">
                        {formatCurrency(segTot.amount)}
                        {segTot.ats ? ` · ATS ${formatCurrency(Math.round(segTot.ats))}` : ""}
                      </td>
                      <td className="px-2 py-1.5">{segTot.af != null ? formatIndian(segTot.af) : "ratio above"}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
              <span className="text-xs text-gray-500 font-medium">Day-wise targets</span>
              <button
                type="button"
                className={btnGhost}
                onClick={() => downloadRpmTargetTemplate(month).catch(notifyError)}
              >
                <Download className="w-3.5 h-3.5" /> Download format
              </button>
              <div className={box}>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx"
                  className="hidden"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name || "")}
                />
                <button
                  type="button"
                  className="text-xs font-semibold text-primary-700 hover:underline"
                  onClick={() => fileRef.current?.click()}
                >
                  {fileName || "Choose CSV / XLSX…"}
                </button>
                <button
                  type="button"
                  className={btnPrimary}
                  disabled={busy}
                  onClick={async () => {
                    const file = fileRef.current?.files?.[0];
                    if (!file) return toast.error("Choose a file first.");
                    const fd = new FormData();
                    fd.append("file", file);
                    const ok = await runWrite(
                      () => uploadRpmTargetFile(fd),
                      (r) => `Uploaded ${r.days ?? 0} days (${r.from} → ${r.to}), ${r.values ?? 0} values`,
                    );
                    if (ok && fileRef.current) {
                      fileRef.current.value = "";
                      setFileName("");
                    }
                  }}
                >
                  <Upload className="w-3.5 h-3.5" /> Upload
                </button>
              </div>
              <button
                type="button"
                className={btnGhost}
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`Clear uploaded day-wise targets for ${month}?`)) return;
                  runWrite(() => clearRpmTargets(month), "Cleared uploaded targets");
                }}
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear upload
              </button>
            </div>
          )}
        </div>
      </details>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="MTD Disbursed"
          value={fmtCompact(k.mtd_amt)}
          theme="green"
          icon={Banknote}
          subtitle={hasTarget ? `${k.amt_ach_pct ?? 0}% of ${fmtCompact(k.target_amt)} target` : "completed disbursals"}
        />
        <KPICard
          label="vs Pace to Date"
          value={k.pace_pct != null ? `${k.pace_pct}%` : "—"}
          theme={k.pace_pct != null && k.pace_pct < 90 ? "red" : "blue"}
          icon={TrendingUp}
          subtitle={hasTarget ? `${k.full_days ?? 0} full days: ${fmtCompact(k.full_amt)} vs ${fmtCompact(k.pace_expected_amt)}` : "set target to measure pace"}
        />
        <KPICard
          label="Needed / Remaining Day"
          value={k.need_amt_day != null ? fmtCompact(k.need_amt_day) : "—"}
          theme="amber"
          icon={Target}
          subtitle={k.need_amt_day != null ? `≈ ${formatIndian(Math.round(k.need_cnt_day || 0))} loans/day for ${k.rem_days} days` : `${k.rem_days ?? 0} days remaining`}
        />
        <KPICard
          label="Projected Month End"
          value={k.projected != null ? fmtCompact(k.projected) : "—"}
          theme="purple"
          icon={Activity}
          subtitle={k.run_rate != null ? `run rate ${fmtCompact(Math.round(k.run_rate))}/day${k.projected_pct != null ? ` → ${k.projected_pct}% of target` : ""}` : "needs completed days"}
        />
        <KPICard
          label="MTD Disbursals"
          value={formatIndian(k.mtd_disb)}
          theme="navy"
          icon={Banknote}
          subtitle={k.target_disb ? `target ${formatIndian(k.target_disb)}` : `ATS ${k.mtd_ats ? formatCurrency(k.mtd_ats) : "—"}`}
        />
        <KPICard
          label="MTD AF Payments"
          value={formatIndian(k.mtd_af)}
          theme="light-blue"
          icon={IndianRupee}
          subtitle={k.target_af ? `target ${formatIndian(k.target_af)}` : "completed assessment fees"}
        />
        <KPICard
          label="MTD Journeys Started"
          value={formatIndian(k.mtd_started)}
          theme="blue"
          icon={Activity}
          subtitle={k.target_started ? `target ${formatIndian(k.target_started)}` : "workflows started"}
        />
        <KPICard
          label="MTD Collections"
          value={fmtCompact(k.mtd_coll)}
          theme="orange"
          icon={IndianRupee}
          subtitle={`ATS MTD ${k.mtd_ats ? formatCurrency(k.mtd_ats) : "—"}`}
        />
      </div>

      {/* Cumulative Target vs Actual Chart */}
      <SectionHeader icon={TrendingUp} title="Cumulative Disbursal ₹ (Lakhs)" />
      <ChartCard
        title="Actual vs Target (cumulative)"
        subtitle={`${d.month_label} · completed disbursals in ₹ Lakhs`}
      >
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={chart} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis unit=" L" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [`₹${Number(v).toFixed(2)} L`, n]} />
            <Legend />
            {hasTarget && (
              <Line
                type="monotone"
                dataKey="target"
                name="Target (cumulative)"
                stroke={RPM.amount}
                strokeDasharray="5 4"
                dot={false}
              />
            )}
            <Line
              type="monotone"
              dataKey="actual"
              name="Actual (cumulative)"
              stroke={RPM.disbursals}
              strokeWidth={2.5}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Overall Target vs Actual Table */}
      {overall.length > 0 && (
        <ChartCard
          title={`Overall — ${d.month_label} target vs actual`}
          subtitle="Pace and daily averages use completed days only; today is still running"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Metric</th>
                  <th className="py-2 pr-4 font-medium text-right">Target</th>
                  <th className="py-2 pr-4 font-medium text-right">Actual</th>
                  <th className="py-2 pr-4 font-medium text-right">Achieved %</th>
                  <th className="py-2 pr-4 font-medium text-right">vs Pace %</th>
                  <th className="py-2 pr-4 font-medium text-right">Gap (pp)</th>
                  <th className="py-2 pr-4 font-medium text-right">Needed / day</th>
                  <th className="py-2 pr-4 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {overall.map((r) => (
                  <tr key={r.metric} className="border-b border-gray-100">
                    <td className="py-2 pr-4 font-medium text-gray-800">{r.metric}</td>
                    <td className="py-2 pr-4 text-right">{fmtAuto(r.target, r.fmt)}</td>
                    <td className="py-2 pr-4 text-right font-semibold">{fmtAuto(r.actual, r.fmt)}</td>
                    <td className="py-2 pr-4 text-right">{r.ach != null ? `${r.ach}%` : "—"}</td>
                    <td className="py-2 pr-4 text-right">{r.pace != null ? `${r.pace}%` : "—"}</td>
                    <td className="py-2 pr-4 text-right">{r.gap_pp != null ? `${r.gap_pp > 0 ? "+" : ""}${r.gap_pp} pp` : "—"}</td>
                    <td className="py-2 pr-4 text-right">{fmtAuto(r.need, r.fmt)}</td>
                    <td className="py-2 pr-4 text-xs text-gray-400">{r.note || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      )}

      {/* Day-by-Day Table */}
      <SectionHeader icon={Calendar} title="Daily — Target vs Actual" />
      <ChartCard
        title="Day-by-day breakdown"
        subtitle="Event dates (IST) · uploaded day-wise targets override equal monthly splits"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-3 font-medium">Day</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium text-right">Started</th>
                <th className="py-2 pr-3 font-medium text-right">AF</th>
                <th className="py-2 pr-3 font-medium text-right">Disb</th>
                <th className="py-2 pr-3 font-medium text-right">Target</th>
                <th className="py-2 pr-3 font-medium text-right">Disb ₹</th>
                <th className="py-2 pr-3 font-medium text-right">Target ₹</th>
                <th className="py-2 pr-3 font-medium text-right">Ach %</th>
                <th className="py-2 pr-3 font-medium text-right">ATS ₹</th>
                <th className="py-2 pr-3 font-medium text-right">AF→Disb %</th>
                <th className="py-2 pr-3 font-medium text-right">Cum ₹</th>
                <th className="py-2 pr-3 font-medium text-right">Cum Ach %</th>
                <th className="py-2 pr-3 font-medium">Target Source</th>
              </tr>
            </thead>
            <tbody>
              {days.map((r) => (
                <tr key={r.date} className="border-b border-gray-100">
                  <td className="py-2 pr-3 whitespace-nowrap font-medium">{r.label}</td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 rounded-md font-semibold capitalize ${STATUS_BADGE[r.status] || "bg-gray-100 text-gray-500"}`}>
                      {r.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right">{r.started != null ? formatIndian(r.started) : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.af != null ? formatIndian(r.af) : "—"}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{r.disb != null ? formatIndian(r.disb) : "—"}</td>
                  <td className="py-2 pr-3 text-right text-gray-500">{r.t_disb ? formatIndian(Math.round(r.t_disb)) : "—"}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{r.amt != null ? fmtCompact(r.amt) : "—"}</td>
                  <td className="py-2 pr-3 text-right text-gray-500">{r.t_amt ? fmtCompact(r.t_amt) : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.amt_ach != null ? `${r.amt_ach}%` : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.ats ? formatCurrency(r.ats) : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.af_to_disb != null ? `${r.af_to_disb}%` : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.cum_amt != null ? fmtCompact(r.cum_amt) : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.cum_ach != null ? `${r.cum_ach}%` : "—"}</td>
                  <td className="py-2 pr-3 text-gray-400">{r.target_source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Lender x Fresh/Repeat */}
      {segments.length > 0 && (
        <ChartCard
          title={`Lender × fresh / repeat — ${d.month_label}`}
          subtitle="Fresh = customer's first completed disbursal across all history; Repeat = subsequent loan"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-3 font-medium">Lender</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium text-right">Target Disb</th>
                  <th className="py-2 pr-3 font-medium text-right">MTD Disb</th>
                  <th className="py-2 pr-3 font-medium text-right">Ach %</th>
                  <th className="py-2 pr-3 font-medium text-right">Target ₹</th>
                  <th className="py-2 pr-3 font-medium text-right">MTD ₹</th>
                  <th className="py-2 pr-3 font-medium text-right">Ach %</th>
                  <th className="py-2 pr-3 font-medium text-right">Target AF</th>
                  <th className="py-2 pr-3 font-medium text-right">MTD AF</th>
                </tr>
              </thead>
              <tbody>
                {segments.map((r) => (
                  <tr key={`${r.lender}-${r.ctype}`} className="border-b border-gray-100">
                    <td className="py-2 pr-3">{r.lender.split(" ")[0]}</td>
                    <td className="py-2 pr-3">{r.ctype}</td>
                    <td className="py-2 pr-3 text-right text-gray-500">{r.t_cnt != null ? formatIndian(r.t_cnt) : "—"}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatIndian(r.a_cnt)}</td>
                    <td className="py-2 pr-3 text-right">{r.ach_cnt != null ? `${r.ach_cnt}%` : "—"}</td>
                    <td className="py-2 pr-3 text-right text-gray-500">{r.t_amt != null ? fmtCompact(r.t_amt) : "—"}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{fmtCompact(r.a_amt)}</td>
                    <td className="py-2 pr-3 text-right">{r.ach_amt != null ? `${r.ach_amt}%` : "—"}</td>
                    <td className="py-2 pr-3 text-right text-gray-500">{r.t_af != null ? formatIndian(r.t_af) : "—"}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.a_af)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      )}

      {/* MTD by Lender & Source */}
      <SectionHeader icon={Building2} title="MTD Mix" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="MTD by lender" subtitle="All lenders (lender filter ignored here)">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-3 font-medium">Lender</th>
                  <th className="py-2 pr-3 font-medium text-right">AF Paid</th>
                  <th className="py-2 pr-3 font-medium text-right">Disbursed</th>
                  <th className="py-2 pr-3 font-medium text-right">AF→Disb %</th>
                  <th className="py-2 pr-3 font-medium text-right">Amount ₹</th>
                  <th className="py-2 pr-3 font-medium text-right">Share</th>
                  <th className="py-2 pr-3 font-medium text-right">ATS ₹</th>
                </tr>
              </thead>
              <tbody>
                {byLender.map((r) => (
                  <tr key={r.lender} className={`border-b border-gray-100 ${r.is_total ? "bg-primary-50/50 font-semibold" : ""}`}>
                    <td className="py-2 pr-3">{r.lender === "Overall" ? "Overall" : r.lender.split(" ")[0]}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.af)}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.disb)}</td>
                    <td className="py-2 pr-3 text-right">{r.af_disb_pct != null ? `${r.af_disb_pct}%` : "—"}</td>
                    <td className="py-2 pr-3 text-right">{fmtCompact(r.amt)}</td>
                    <td className="py-2 pr-3 text-right">{r.share_pct != null ? `${r.share_pct}%` : "—"}</td>
                    <td className="py-2 pr-3 text-right">{r.ats ? formatCurrency(r.ats) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="MTD by UTM source (top 15)" subtitle="Attributed via application_id">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-3 font-medium">Source</th>
                  <th className="py-2 pr-3 font-medium text-right">Users</th>
                  <th className="py-2 pr-3 font-medium text-right">Apps</th>
                  <th className="py-2 pr-3 font-medium text-right">Disbursed</th>
                  <th className="py-2 pr-3 font-medium text-right">Amount ₹</th>
                  <th className="py-2 pr-3 font-medium text-right">ATS ₹</th>
                </tr>
              </thead>
              <tbody>
                {bySource.map((r) => (
                  <tr key={r.source} className="border-b border-gray-100">
                    <td className="py-2 pr-3 max-w-[160px] truncate" title={r.source}>{r.source}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.users)}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.applications)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatIndian(r.disb)}</td>
                    <td className="py-2 pr-3 text-right">{fmtCompact(r.amt)}</td>
                    <td className="py-2 pr-3 text-right">{r.ats ? formatCurrency(r.ats) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
