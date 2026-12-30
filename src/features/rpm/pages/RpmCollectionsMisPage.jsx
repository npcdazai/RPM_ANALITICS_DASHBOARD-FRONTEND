import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  AlertOctagon, AlertTriangle, CalendarCheck, CalendarClock, CalendarDays,
  CheckCircle2, Download, GitCompare, Grid3X3, HandCoins, IndianRupee,
  Landmark, Minus, Plus, Repeat2, Save, ShieldCheck, Wallet,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
} from "recharts";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { fmtCompact, formatCurrency, formatIndian } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import { notifyError } from "@/lib/notify";
import KPICard from "@/components/common/KPICard";
import ClassTable from "@/features/rpm/components/ClassTable";
import DownloadPageTables from "@/features/rpm/components/DownloadPageTables";
import { downloadTables } from "@/features/collections/lib/xlsx";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmCollMisMeta, useRpmCollMisOverview, useRpmCollMisDues,
  useRpmCollMisSameDay, useRpmCollMisProgress, useRpmCollMisOverdue,
  useRpmCollMisPayments, useRpmCollMisNpa, saveRpmNpaLedgerEntry,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const TABS = [
  ["overview", "Overview"],
  ["month", "Month-wise"],
  ["day", "Day-wise"],
  ["same-day", "Same day"],
  ["progress", "Recovery progress"],
  ["overdue", "Overdue (DPD)"],
  ["payments", "Payments & Mandate"],
  ["npa", "NPA & Ledger"],
];

const TIMING_COLORS = {
  "Before due date": "#166534",
  "On due date": "#258A20",
  "1–7 days late": "#A8D96C",
  "8–15 days late": "#F59E0B",
  "16–30 days late": "#EA7317",
  "31–60 days late": "#DC5318",
  "61–90 days late": "#B91C1C",
  "91+ days late": "#7F1D1D",
  "Closed without payment record": "#94A3B8",
};

const MODE_COLORS = {
  UPI: "#258A20",
  "Debit card": "#0284C7",
  "Net banking": "#F59E0B",
  "Direct / Mandate / Other": "#64748B",
  "Closed without payment record": "#CBD5E1",
};

const fmtLakhs = (v) => (v == null ? "—" : fmtCompact(v));
const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);
const fmtPp = (v) => (v == null ? "—" : `${v > 0 ? "+" : ""}${Number(v).toFixed(2)} pp`);

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const monthBounds = (iso) => {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return [`${y}-${String(m).padStart(2, "0")}-01`, `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`];
};

/* Was CSV (downloadCsv); now Excel (gap batch 6: xlsx on the Collections MIS tables). */
function downloadXlsx(filename, headers, rows) {
  const name = filename;
  downloadTables(name, [{
    name: "Collections MIS", title: name.replace(/\.xlsx$/, ""), head: headers,
    rows: rows.map((r) => r.map((v) => (v === null || v === undefined ? "" : v))),
    xkinds: headers.map((h, i) => (i === 0 ? "" : /%/.test(h) ? "P" : rows.some((r) => typeof r[i] === "number") ? "N" : "")),
  }], [["Downloaded", new Date().toLocaleString("en-IN")]]);
}

const bandCls = (v) => {
  if (v == null) return "text-gray-300 bg-gray-50/50";
  if (v < 5) return "bg-emerald-700 text-white font-semibold";
  if (v < 10) return "bg-emerald-200 text-emerald-950 font-semibold";
  if (v < 15) return "bg-amber-200 text-amber-950 font-semibold";
  return "bg-red-200 text-red-950 font-bold";
};

const chipBtn = (active) =>
  `px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
    active ? "bg-primary-600 text-white shadow-sm" : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
  }`;

export default function RpmCollectionsMisPage() {
  const metaQ = useRpmCollMisMeta();
  const td = metaQ.data?.today_ist || todayIso();

  /* Shared bar (24-Dec round 2): dates and Lender come from the page-wide
     filter (URL + localStorage). Here the dates are EMI DUE dates, so the To
     date may run ahead of today. Channel is not applied (lender only). "As
     of" stays a page control: it is a time-travel point, not a range. */
  const rpmF = useRpmFilter();
  const [tab, setTab] = useState("overview");
  const [asof, setAsof] = useState(null);
  const tabRef = useRef(null);

  const effFrom = rpmF.range.from || metaQ.data?.min_due || "2025-12-08";
  const effTo = rpmF.range.to || metaQ.data?.max_due || td;
  const effAsof = asof || metaQ.data?.today_ist || td;
  const effLender = rpmF.lender || undefined;

  const fullMonth = () => {
    const [f, t] = monthBounds(metaQ.data?.today_ist || td);
    rpmF.setCustomRange(f, t);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Collections MIS</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Due-cohort performance, as-of time-travel recovery, DPD ageing, payment timing &amp; lender settlement ledger.
            The dates are EMI due dates.
          </p>
        </div>
        <LiveBadge lastUpdated={metaQ.lastUpdated} onRefresh={metaQ.refetch} />
      </div>

      <RpmFilterBar
        f={rpmF}
        maxDate={null}
        lenders={metaQ.data?.lenders}
        support={{ channel: "Collections MIS: lender only (a due-cohort view of the loan book)" }}
        endpoints={[
          "/rpm/collections/mis/overview", "/rpm/collections/mis/dues", "/rpm/collections/mis/same-day",
          "/rpm/collections/mis/progress", "/rpm/collections/mis/overdue", "/rpm/collections/mis/payments",
          "/rpm/collections/mis/npa",
        ]}
        extra={
          <>
            <button type="button" onClick={fullMonth} className={chipBtn(false)}
              title="This calendar month, including EMIs not yet due">
              Full month
            </button>
            <label className="flex items-center gap-1.5 rounded-xl border border-primary-300 bg-primary-50/40 px-3 py-2 text-xs font-medium text-gray-600 shadow-sm"
              title="Evaluate recovery & unpaid position as of this IST date">
              As of
              <input type="date" aria-label="As of date" value={effAsof} onChange={(e) => setAsof(e.target.value)}
                className="bg-transparent text-xs font-semibold text-primary-800 focus:outline-none" />
            </label>
          </>
        }
      />

      {/* Tab strip */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white/70 p-1.5 rounded-xl border border-gray-200">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={chipBtn(tab === k)}>
            {label}
          </button>
        ))}
        <div className="ml-auto">
          <DownloadPageTables targetRef={tabRef} filename={`rpm_collections_mis_${tab}_${effFrom}_${effTo}.xlsx`}
            meta={[["Due dates", `${effFrom} to ${effTo}`], ["As of", effAsof], ["Lender", effLender || "All lenders"]]} />
        </div>
      </div>

      <div ref={tabRef} className="space-y-5">

      {tab === "overview" && <MisOverviewTab d0={effFrom} d1={effTo} asof={effAsof} lender={effLender} />}
      {tab === "month" && <MisDuesTab kind="month" d0={effFrom} d1={effTo} asof={effAsof} lender={effLender} />}
      {tab === "day" && <MisDuesTab kind="day" d0={effFrom} d1={effTo} asof={effAsof} lender={effLender} />}
      {tab === "same-day" && <MisSameDayTab asof={effAsof} lender={effLender} />}
      {tab === "progress" && <MisProgressTab d0={effFrom} d1={effTo} asof={effAsof} lender={effLender} />}
      {tab === "overdue" && <MisOverdueTab d0={effFrom} d1={effTo} asof={effAsof} lender={effLender} />}
      {tab === "payments" && <MisPaymentsTab d0={effFrom} d1={effTo} asof={effAsof} lender={effLender} />}
      {tab === "npa" && <MisNpaLedgerTab asof={effAsof} lender={effLender} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Overview Tab
// ---------------------------------------------------------------------------
function MisOverviewTab({ d0, d1, asof, lender }) {
  const q = useRpmCollMisOverview({ date_from: d0, date_to: d1, asof, lender });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const d = q.data || {};
  const s = d.summary || {};
  const f = d.fresh || {};
  const r = d.repeat || {};
  const up = d.upcoming || {};
  const lenders = d.by_lender || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="EMI due (to as-of)"
          value={fmtCompact(s.amt)}
          theme="blue"
          icon={IndianRupee}
          subtitle={`${formatIndian(s.count)} loans (${d.from}–${d.to}) · Fresh ${fmtCompact(f.amt)} | Repeat ${fmtCompact(r.amt)}`}
        />
        <KPICard
          label="Collected vs EMI due"
          value={fmtCompact(s.paid_amt)}
          theme="green"
          icon={HandCoins}
          subtitle={`${fmtPct(s.paid_pct)} · Fresh ${fmtPct(f.paid_pct)} | Repeat ${fmtPct(r.paid_pct)} · Cash ${fmtCompact(s.cash_collected)}`}
        />
        <KPICard
          label="Unpaid EMI balance"
          value={fmtCompact(s.recv_amt)}
          theme="amber"
          icon={AlertTriangle}
          subtitle={`${formatIndian(s.recv_count)} loans (${fmtPct(s.unpaid_pct)}) · Fresh ${fmtPct(f.unpaid_pct)} | Repeat ${fmtPct(r.unpaid_pct)}`}
        />
        <KPICard
          label="Upcoming dues remaining"
          value={up.has_upcoming ? fmtCompact(up.amt) : "₹0"}
          theme="teal"
          icon={CalendarClock}
          subtitle={up.has_upcoming
            ? `${formatIndian(up.count)} loans (${up.from}–${up.to}) · ${fmtCompact(up.to_collect)} left (${fmtCompact(up.collected_early)} prepaid)`
            : "Selected window has ended by as-of date"}
        />
      </div>

      {lenders.length > 0 && (
        <ClassTable title="By lender" subtitle={`EMIs due ${d.from} to ${d.to}, as of ${d.asof}`}
          columns={[
            { key: "lender", label: "Lender", fmt: "text" },
            { key: "count", label: "EMIs due", fmt: "int", group: "Due" },
            { key: "amt", label: "EMI amount", fmt: "lakh", group: "Due" },
            { key: "full_paid", label: "Fully paid", fmt: "int", pctOf: "count", pctLabel: "% paid", group: "Collected" },
            { key: "paid_amt", label: "Collected", fmt: "lakh", pctOf: "amt", pctLabel: "% of due ₹", group: "Collected" },
            { key: "partial", label: "Part paid", fmt: "int", group: "Collected" },
            { key: "recv_count", label: "Unpaid", fmt: "int", group: "Unpaid" },
            { key: "recv_amt", label: "Unpaid ₹", fmt: "lakh", pctOf: "amt", pctLabel: "% unpaid", group: "Unpaid" },
            { key: "outstanding_amt", label: "Outstanding", fmt: "lakh", group: "Unpaid" },
          ]}
          rows={lenders} rowKey={(r) => r.lender}
          chart={{ x: "lender", series: ["paid_amt", "recv_amt"], type: "bar", stacked: true }}
          filename="rpm_collections_mis_by_lender.xlsx" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <ChartCard title="Dues by lender" subtitle={`Collected vs Unpaid against scheduled EMI due (${d.from} to ${d.to}, as of ${d.asof})`}>
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={lenders} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid {...GRID} horizontal={false} />
                <XAxis type="number" {...AXIS} tickFormatter={moneyAxis} />
                <YAxis type="category" dataKey="lender" width={160} tick={{ fontSize: 11, fill: "#4B5563" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => formatCurrency(val)} />
                <Legend itemSorter={null} />
                <Bar dataKey="paid_amt" name="Collected (EMI)" stackId="a" fill={RPM.disbursals} radius={[0, 0, 0, 0]} />
                <Bar dataKey="recv_amt" name="Unpaid (EMI)" stackId="a" fill={RPM.rejected} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-gray-800">Largest unpaid due dates</h3>
          {!(d.top_unpaid_days || []).length ? (
            <p className="text-xs text-gray-400 py-6 text-center">No unpaid EMIs in this window.</p>
          ) : (
            <div className="space-y-2.5">
              {d.top_unpaid_days.map((item) => (
                <div key={item.date} className="p-3 rounded-xl bg-red-50/50 border border-red-100">
                  <div className="flex justify-between items-center text-sm font-bold text-gray-800">
                    <span>{item.date}</span>
                    <span className="text-red-700">{fmtCompact(item.recv_amt)}</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {fmtPct(item.unpaid_pct)} unpaid · {formatIndian(item.recv_count)} of {formatIndian(item.count)} loans
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lender & Fresh/Repeat comparison */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-gray-800">Lender comparison · Fresh vs Repeat clients</h3>
            <p className="text-xs text-gray-500">Fresh = first disbursed RapidMoney loan for that customer_id; Repeat = 2nd+ loan</p>
          </div>
          <button
            type="button"
            onClick={() => downloadXlsx(
              `rpm_coll_overview_${d.from}_${d.to}.xlsx`,
              ["Lender", "Segment", "Loans Due", "EMI Due", "Collected", "% Paid", "Cash (incl Charges)", "Unpaid Loans", "Unpaid Amt", "% Unpaid"],
              lenders.flatMap((l) => [
                [l.lender, "All", l.count, l.amt, l.paid_amt, l.paid_pct, l.cash_collected, l.recv_count, l.recv_amt, l.unpaid_pct],
                [l.lender, "Fresh", l.fresh?.count, l.fresh?.amt, l.fresh?.paid_amt, l.fresh?.paid_pct, l.fresh?.cash_collected, l.fresh?.recv_count, l.fresh?.recv_amt, l.fresh?.unpaid_pct],
                [l.lender, "Repeat", l.repeat?.count, l.repeat?.amt, l.repeat?.paid_amt, l.repeat?.paid_pct, l.repeat?.cash_collected, l.repeat?.recv_count, l.repeat?.recv_amt, l.repeat?.unpaid_pct],
              ]),
            )}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
        </div>
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Lender / Segment</th>
              <th className="py-2 px-3">Due Loans</th>
              <th className="py-2 px-3">EMI Due</th>
              <th className="py-2 px-3">Collected</th>
              <th className="py-2 px-3">% Paid</th>
              <th className="py-2 px-3">Unpaid Loans</th>
              <th className="py-2 px-3">Unpaid Amt</th>
              <th className="py-2 px-3">% Unpaid</th>
            </tr>
          </thead>
          <tbody>
            {lenders.map((l) => (
              <LenderGroupRows key={l.lender} item={l} />
            ))}
            <tr className="bg-primary-50/70 font-bold border-t-2 border-primary-200 text-gray-900">
              <td className="py-2.5 px-3 text-left">Total</td>
              <td className="py-2.5 px-3">{formatIndian(s.count)}</td>
              <td className="py-2.5 px-3">{formatCurrency(s.amt)}</td>
              <td className="py-2.5 px-3 text-primary-700">{formatCurrency(s.paid_amt)}</td>
              <td className="py-2.5 px-3">{fmtPct(s.paid_pct)}</td>
              <td className="py-2.5 px-3">{formatIndian(s.recv_count)}</td>
              <td className="py-2.5 px-3 text-red-700">{formatCurrency(s.recv_amt)}</td>
              <td className="py-2.5 px-3">{fmtPct(s.unpaid_pct)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LenderGroupRows({ item }) {
  const segs = [
    { key: "fresh", label: "↳ Fresh clients", data: item.fresh },
    { key: "repeat", label: "↳ Repeat clients", data: item.repeat },
  ];
  return (
    <>
      <tr className="border-b border-gray-100 bg-gray-50/60 font-semibold text-gray-800">
        <td className="py-2 px-3 text-left">{item.lender}</td>
        <td className="py-2 px-3">{formatIndian(item.count)}</td>
        <td className="py-2 px-3">{formatCurrency(item.amt)}</td>
        <td className="py-2 px-3 text-primary-700">{formatCurrency(item.paid_amt)}</td>
        <td className="py-2 px-3">{fmtPct(item.paid_pct)}</td>
        <td className="py-2 px-3">{formatIndian(item.recv_count)}</td>
        <td className="py-2 px-3 text-red-700">{formatCurrency(item.recv_amt)}</td>
        <td className="py-2 px-3">{fmtPct(item.unpaid_pct)}</td>
      </tr>
      {segs.map((sg) => sg.data && (
        <tr key={sg.key} className="border-b border-gray-100 text-gray-600">
          <td className="py-1.5 px-3 pl-7 text-left">{sg.label}</td>
          <td className="py-1.5 px-3">{formatIndian(sg.data.count)}</td>
          <td className="py-1.5 px-3">{formatCurrency(sg.data.amt)}</td>
          <td className="py-1.5 px-3">{formatCurrency(sg.data.paid_amt)}</td>
          <td className="py-1.5 px-3">{fmtPct(sg.data.paid_pct)}</td>
          <td className="py-1.5 px-3">{formatIndian(sg.data.recv_count)}</td>
          <td className="py-1.5 px-3">{formatCurrency(sg.data.recv_amt)}</td>
          <td className="py-1.5 px-3">{fmtPct(sg.data.unpaid_pct)}</td>
        </tr>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// 2 & 3. Month-wise / Day-wise Dues Tab
// ---------------------------------------------------------------------------
function MisDuesTab({ kind, d0, d1, asof, lender }) {
  const q = useRpmCollMisDues({ kind, date_from: d0, date_to: d1, asof, lender });
  const [open, setOpen] = useState({});
  const [showPartial, setShowPartial] = useState(false);

  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const { rows = [], total = {} } = q.data || {};
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const chartData = kind === "month" ? rows : rows.slice(-31);
  // Gap batch 6: the three largest unpaid days (or months), called out.
  // Only dues already reached by the as-of date (later EMIs are unpaid because not due yet).
  const largest = [...rows].filter((r) => Number(r.recv_amt) > 0 && (!asof || String(r.key) <= asof))
    .sort((a, b) => Number(b.recv_amt) - Number(a.recv_amt)).slice(0, 3);

  return (
    <div className="space-y-6">
      {largest.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-testid="largest-unpaid">
          {largest.map((r, i) => (
            <div key={r.key} className="rounded-2xl border border-red-100 bg-red-50/60 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-red-700">
                Largest unpaid {kind === "month" ? "month" : "day"} #{i + 1}
              </p>
              <p className="mt-0.5 text-lg font-bold text-gray-900">{r.key}</p>
              <p className="text-xs text-gray-600">
                {formatCurrency(r.recv_amt)} unpaid · {formatIndian(r.recv_count)} loans · {fmtPct(r.unpaid_pct)} of due
              </p>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title={`${kind === "month" ? "Monthly" : "Daily"} collected vs unpaid`} subtitle="Scheduled EMI breakdown">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="key" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={moneyAxis} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
              <Legend itemSorter={null} />
              <Bar dataKey="paid_amt" name="Collected" stackId="a" fill={RPM.disbursals} />
              <Bar dataKey="recv_amt" name="Unpaid" stackId="a" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="% unpaid trend" subtitle="Share of due EMI remaining unpaid as of selected date">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="key" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={(v) => `${v}%`} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtPct(v)} />
              <Line type="monotone" dataKey="unpaid_pct" name="% Unpaid" stroke={RPM.rejected} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-gray-800">{kind === "month" ? "Month-wise" : "Day-wise"} dues &amp; vs yesterday</h3>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
              <input type="checkbox" checked={showPartial} onChange={(e) => setShowPartial(e.target.checked)} />
              Show partial payment cols
            </label>
            <button
              type="button"
              onClick={() => downloadXlsx(
                `rpm_dues_${kind}_${d0}_${d1}.xlsx`,
                ["Period", "Loans Due", "EMI Due (₹L)", "Full Paid", "Collected (₹L)", "% Paid", "Unpaid Loans", "Unpaid (₹L)", "% Unpaid", "% Unpaid Yday", "Change pp", "Recovered Since Yday"],
                rows.map((r) => [r.key, r.count, (r.amt / 1e5).toFixed(2), r.full_paid, (r.paid_amt / 1e5).toFixed(2), r.paid_pct, r.recv_count, (r.recv_amt / 1e5).toFixed(2), r.unpaid_pct, r.yday_unpaid_pct, r.change_pp, r.recovered_since_yday]),
              )}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
          </div>
        </div>
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">{kind === "month" ? "Due month" : "Due date"}</th>
              <th className="py-2 px-2">Due loans</th>
              <th className="py-2 px-2">EMI</th>
              <th className="py-2 px-2">Paid (cnt)</th>
              <th className="py-2 px-2">Collected</th>
              <th className="py-2 px-2">% Paid</th>
              {showPartial && <th className="py-2 px-2">Partial (cnt)</th>}
              {showPartial && <th className="py-2 px-2">Partial</th>}
              <th className="py-2 px-2">Unpaid (cnt)</th>
              <th className="py-2 px-2">Unpaid</th>
              <th className="py-2 px-2">% Unpaid</th>
              <th className="py-2 px-2">Yday Unpaid %</th>
              <th className="py-2 px-2">Change (pp)</th>
              <th className="py-2 px-2">Recov. Since Yday</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <DuesExpandableRow key={r.key} row={r} kind={kind} open={open} toggle={toggle} showPartial={showPartial} />
            ))}
            <tr className="bg-primary-50/70 font-bold border-t-2 border-primary-200 text-gray-900">
              <td className="py-2.5 px-3 text-left">Total</td>
              <td className="py-2.5 px-2">{formatIndian(total.count)}</td>
              <td className="py-2.5 px-2">{fmtLakhs(total.amt)}</td>
              <td className="py-2.5 px-2">{formatIndian(total.full_paid)}</td>
              <td className="py-2.5 px-2 text-primary-700">{fmtLakhs(total.paid_amt)}</td>
              <td className="py-2.5 px-2">{fmtPct(total.paid_pct)}</td>
              {showPartial && <td className="py-2.5 px-2">{formatIndian(total.partial)}</td>}
              {showPartial && <td className="py-2.5 px-2">{fmtLakhs(total.partial_amt)}</td>}
              <td className="py-2.5 px-2">{formatIndian(total.recv_count)}</td>
              <td className="py-2.5 px-2 text-red-700">{fmtLakhs(total.recv_amt)}</td>
              <td className="py-2.5 px-2">{fmtPct(total.unpaid_pct)}</td>
              <td className="py-2.5 px-2">{fmtPct(total.yday_unpaid_pct)}</td>
              <td className="py-2.5 px-2">{fmtPp(total.change_pp)}</td>
              <td className="py-2.5 px-2 text-primary-700">{total.recovered_since_yday != null ? formatCurrency(total.recovered_since_yday) : "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DuesExpandableRow({ row, kind, open, toggle, showPartial }) {
  const isM = kind === "month";
  const mOpen = !!open[row.key];
  const chCls = row.change_pp == null ? "text-gray-400" : row.change_pp <= 0 ? "text-emerald-700 font-semibold" : "text-red-700 font-semibold";
  return (
    <>
      <tr className={`border-b border-gray-100 ${mOpen ? "bg-primary-50/30 font-semibold" : "hover:bg-gray-50"}`}>
        <td className="py-2 px-3 text-left whitespace-nowrap">
          {isM && (row.lenders || []).length > 0 && (
            <button type="button" onClick={() => toggle(row.key)}
              className="inline-flex items-center justify-center w-4 h-4 mr-2 rounded border border-primary-300 text-primary-700">
              {mOpen ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
            </button>
          )}
          {row.key}
        </td>
        <td className="py-2 px-2">{formatIndian(row.count)}</td>
        <td className="py-2 px-2">{fmtLakhs(row.amt)}</td>
        <td className="py-2 px-2">{formatIndian(row.full_paid)}</td>
        <td className="py-2 px-2 text-primary-700">{fmtLakhs(row.paid_amt)}</td>
        <td className="py-2 px-2">{fmtPct(row.paid_pct)}</td>
        {showPartial && <td className="py-2 px-2 text-gray-500">{formatIndian(row.partial)}</td>}
        {showPartial && <td className="py-2 px-2 text-gray-500">{fmtLakhs(row.partial_amt)}</td>}
        <td className="py-2 px-2">{formatIndian(row.recv_count)}</td>
        <td className="py-2 px-2 text-red-700">{fmtLakhs(row.recv_amt)}</td>
        <td className="py-2 px-2 font-bold">{fmtPct(row.unpaid_pct)}</td>
        <td className="py-2 px-2">{fmtPct(row.yday_unpaid_pct)}</td>
        <td className={`py-2 px-2 ${chCls}`}>{fmtPp(row.change_pp)}</td>
        <td className="py-2 px-2 text-emerald-700">{row.recovered_since_yday != null ? formatCurrency(row.recovered_since_yday) : "—"}</td>
      </tr>
      {mOpen && (row.lenders || []).map((ln) => {
        const lKey = `${row.key}::${ln.key}`;
        const lOpen = !!open[lKey];
        return (
          <LenderDuesRows key={lKey} row={ln} lKey={lKey} lOpen={lOpen} toggle={toggle} showPartial={showPartial} />
        );
      })}
    </>
  );
}

function LenderDuesRows({ row, lKey, lOpen, toggle, showPartial }) {
  return (
    <>
      <tr className="border-b border-gray-100 bg-gray-50/70 text-gray-700">
        <td className="py-1.5 px-3 pl-8 text-left font-medium whitespace-nowrap">
          {(row.clients || []).length > 0 && (
            <button type="button" onClick={() => toggle(lKey)}
              className="inline-flex items-center justify-center w-4 h-4 mr-2 rounded border border-gray-300 text-gray-600">
              {lOpen ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
            </button>
          )}
          {row.key}
        </td>
        <td className="py-1.5 px-2">{formatIndian(row.count)}</td>
        <td className="py-1.5 px-2">{fmtLakhs(row.amt)}</td>
        <td className="py-1.5 px-2">{formatIndian(row.full_paid)}</td>
        <td className="py-1.5 px-2">{fmtLakhs(row.paid_amt)}</td>
        <td className="py-1.5 px-2">{fmtPct(row.paid_pct)}</td>
        {showPartial && <td className="py-1.5 px-2">{formatIndian(row.partial)}</td>}
        {showPartial && <td className="py-1.5 px-2">{fmtLakhs(row.partial_amt)}</td>}
        <td className="py-1.5 px-2">{formatIndian(row.recv_count)}</td>
        <td className="py-1.5 px-2">{fmtLakhs(row.recv_amt)}</td>
        <td className="py-1.5 px-2">{fmtPct(row.unpaid_pct)}</td>
        <td className="py-1.5 px-2">{fmtPct(row.yday_unpaid_pct)}</td>
        <td className="py-1.5 px-2">{fmtPp(row.change_pp)}</td>
        <td className="py-1.5 px-2">{row.recovered_since_yday != null ? formatCurrency(row.recovered_since_yday) : "—"}</td>
      </tr>
      {lOpen && (row.clients || []).map((c) => (
        <tr key={c.key} className="border-b border-gray-100 text-gray-500">
          <td className="py-1.5 px-3 pl-14 text-left">↳ {c.label}</td>
          <td className="py-1.5 px-2">{formatIndian(c.count)}</td>
          <td className="py-1.5 px-2">{fmtLakhs(c.amt)}</td>
          <td className="py-1.5 px-2">{formatIndian(c.full_paid)}</td>
          <td className="py-1.5 px-2">{fmtLakhs(c.paid_amt)}</td>
          <td className="py-1.5 px-2">{fmtPct(c.paid_pct)}</td>
          {showPartial && <td className="py-1.5 px-2">{formatIndian(c.partial)}</td>}
          {showPartial && <td className="py-1.5 px-2">{fmtLakhs(c.partial_amt)}</td>}
          <td className="py-1.5 px-2">{formatIndian(c.recv_count)}</td>
          <td className="py-1.5 px-2">{fmtLakhs(c.recv_amt)}</td>
          <td className="py-1.5 px-2">{fmtPct(c.unpaid_pct)}</td>
          <td className="py-1.5 px-2">{fmtPct(c.yday_unpaid_pct)}</td>
          <td className="py-1.5 px-2">{fmtPp(c.change_pp)}</td>
          <td className="py-1.5 px-2">{c.recovered_since_yday != null ? formatCurrency(c.recovered_since_yday) : "—"}</td>
        </tr>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// 4. Same Day Comparison Tab
// ---------------------------------------------------------------------------
function MisSameDayTab({ asof, lender }) {
  const [view, setView] = useState("day");
  const [cmpMonth, setCmpMonth] = useState("");
  const q = useRpmCollMisSameDay({ asof, compare_month: cmpMonth || undefined, lender });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const d = q.data || {};
  const dod = d.day_on_day || {};
  const ct = dod.cur_total || {};
  const pt = dod.prev_total || {};
  const mom = d.month_on_month || [];

  const dodChart = (dod.rows || []).map((r) => ({
    label: `Day ${r.day}`,
    cur_unpaid: r.cur?.unpaid_pct,
    prev_unpaid: r.prev?.unpaid_pct,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-3.5 shadow-sm">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setView("day")} className={chipBtn(view === "day")}>Day on day</button>
          <button type="button" onClick={() => setView("month")} className={chipBtn(view === "month")}>Month on month (Day {d.day_num})</button>
        </div>
        {view === "day" && (
          <label className="flex items-center gap-2 text-xs text-gray-600 font-medium">
            Compare against:
            <select value={d.compare_month || ""} onChange={(e) => setCmpMonth(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white">
              {(d.available_months || []).map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {view === "day" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard label={`${d.cur_month} EMI due (Days 1–${d.day_num})`} value={fmtCompact(ct.amt)} theme="blue" icon={IndianRupee}
              subtitle={`${formatIndian(ct.count)} EMIs · ${d.compare_month}: ${fmtCompact(pt.amt)} (${formatIndian(pt.count)})`} />
            <KPICard label="Collected MTD" value={fmtCompact(ct.paid_amt)} theme="green" icon={HandCoins}
              subtitle={`${fmtPct(ct.paid_amt && ct.amt ? 100 * ct.paid_amt / ct.amt : null)} · ${d.compare_month}: ${fmtCompact(pt.paid_amt)}`} />
            <KPICard label="Unpaid MTD" value={fmtCompact(ct.recv_amt)} theme="amber" icon={AlertTriangle}
              subtitle={`${fmtPct(ct.unpaid_pct)} unpaid · ${d.compare_month}: ${fmtCompact(pt.recv_amt)} (${fmtPct(pt.unpaid_pct)})`} />
            <KPICard label={`% unpaid vs ${d.compare_month}`} value={fmtPp(dod.change_pp)}
              theme={dod.change_pp != null && dod.change_pp > 0 ? "red" : "green"} icon={GitCompare}
              subtitle={dod.change_pp != null ? (dod.change_pp <= 0 ? "Better than compared month" : "Higher unpaid than compared month") : "—"} />
          </div>

          <ChartCard title={`% unpaid by day of month · ${d.cur_month} vs ${d.compare_month}`} subtitle={`Measured identically on day ${d.day_num} of each month`}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={dodChart}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="label" {...AXIS} />
                <YAxis {...AXIS} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtPct(v)} />
                <Legend itemSorter={null} />
                <Line type="monotone" dataKey="cur_unpaid" name={d.cur_month} stroke={RPM.disbursals} strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="prev_unpaid" name={d.compare_month} stroke={RPM.amount} strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                  <th className="py-2 px-3 text-left">Day of month</th>
                  <th className="py-2 px-2">{d.cur_month} Loans</th>
                  <th className="py-2 px-2">{d.cur_month} EMI</th>
                  <th className="py-2 px-2">{d.cur_month} Coll</th>
                  <th className="py-2 px-2">{d.cur_month} % Unpaid</th>
                  <th className="py-2 px-2">{d.compare_month} Loans</th>
                  <th className="py-2 px-2">{d.compare_month} EMI</th>
                  <th className="py-2 px-2">{d.compare_month} Coll</th>
                  <th className="py-2 px-2">{d.compare_month} % Unpaid</th>
                  <th className="py-2 px-2">Change (pp)</th>
                </tr>
              </thead>
              <tbody>
                {(dod.rows || []).map((r) => (
                  <tr key={r.day} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-1.5 px-3 text-left font-medium">Day {r.day} ({r.cur_date.slice(5)} vs {r.prev_date?.slice(5) || "—"})</td>
                    <td className="py-1.5 px-2">{formatIndian(r.cur?.count)}</td>
                    <td className="py-1.5 px-2">{fmtLakhs(r.cur?.amt)}</td>
                    <td className="py-1.5 px-2">{fmtLakhs(r.cur?.paid_amt)}</td>
                    <td className="py-1.5 px-2 font-semibold">{fmtPct(r.cur?.unpaid_pct)}</td>
                    <td className="py-1.5 px-2">{r.prev ? formatIndian(r.prev.count) : "—"}</td>
                    <td className="py-1.5 px-2">{r.prev ? fmtLakhs(r.prev.amt) : "—"}</td>
                    <td className="py-1.5 px-2">{r.prev ? fmtLakhs(r.prev.paid_amt) : "—"}</td>
                    <td className="py-1.5 px-2">{fmtPct(r.prev?.unpaid_pct)}</td>
                    <td className={`py-1.5 px-2 font-semibold ${r.change_pp == null ? "text-gray-400" : r.change_pp <= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {fmtPp(r.change_pp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <ChartCard title={`Month-on-month % unpaid measured on Day ${d.day_num} of each month`} subtitle="Fair calendar checkpoint across all RapidMoney months">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={mom}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="month" {...AXIS} />
                <YAxis {...AXIS} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtPct(v)} />
                <Legend itemSorter={null} />
                <Line type="monotone" dataKey="unpaid_pct" name="% Unpaid at day checkpoint" stroke={RPM.rejected} strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="paid_pct" name="% Paid at day checkpoint" stroke={RPM.disbursals} strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
          <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                  <th className="py-2 px-3 text-left">Month</th>
                  <th className="py-2 px-2 text-left">Measured As Of</th>
                  <th className="py-2 px-2">EMIs Due (1–{d.day_num})</th>
                  <th className="py-2 px-2">EMI Amount</th>
                  <th className="py-2 px-2">Collected</th>
                  <th className="py-2 px-2">Unpaid</th>
                  <th className="py-2 px-2">% Unpaid</th>
                </tr>
              </thead>
              <tbody>
                {mom.map((m) => (
                  <tr key={m.month} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2 px-3 text-left font-semibold">{m.month}</td>
                    <td className="py-2 px-2 text-left text-gray-500">{m.measured_asof}</td>
                    <td className="py-2 px-2">{formatIndian(m.count)}</td>
                    <td className="py-2 px-2">{formatCurrency(m.amt)}</td>
                    <td className="py-2 px-2 text-primary-700">{formatCurrency(m.paid_amt)}</td>
                    <td className="py-2 px-2 text-red-700">{formatCurrency(m.recv_amt)}</td>
                    <td className="py-2 px-2 font-bold">{fmtPct(m.unpaid_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Recovery Progress Cohort Matrix
// ---------------------------------------------------------------------------
function MisProgressTab({ d0, d1, asof, lender }) {
  const [mode, setMode] = useState("month");
  const [align, setAlign] = useState("calendar");
  const q = useRpmCollMisProgress({ mode, date_from: d0, date_to: d1, asof, lender });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const { keys = [], cells = [], cohort_count = [] } = q.data || {};
  const isM = mode === "month";

  const cols = align === "age"
    ? keys.map((_, idx) => `${isM ? "M+" : "D+"}${idx}`)
    : keys;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-3.5 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-primary-600" /> Recovery progress · % unpaid EMI by due cohort
          </h3>
          <p className="text-xs text-gray-500">
            {align === "age"
              ? `Aligned by cohort age (${isM ? "M+0 = end of due month" : "D+0 = due date"}) to compare recovery speed across vintages`
              : `Row = due ${isM ? "month" : "date"}; column = snapshot at end of that period (last column as of ${asof})`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setMode("month")} className={chipBtn(mode === "month")}>Month × Month</button>
          <button type="button" onClick={() => setMode("day")} className={chipBtn(mode === "day")}>Day × Day</button>
          <button type="button" onClick={() => setAlign("calendar")} className={chipBtn(align === "calendar")}>Calendar</button>
          <button type="button" onClick={() => setAlign("age")} className={chipBtn(align === "age")}>Cohort age</button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        {!keys.length ? (
          <p className="text-sm text-gray-400 py-8 text-center">No due cohorts found up to {asof}.</p>
        ) : (
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] text-gray-500">
                <th className="py-2 px-3 text-left">{isM ? "Due month" : "Due date"}</th>
                <th className="py-2 px-2">Due loans</th>
                {cols.map((c) => <th key={c} className="py-2 px-2 whitespace-nowrap">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {keys.map((k, i) => {
                const rowCells = cells[i] || [];
                const display = align === "age" ? rowCells.slice(i).concat(Array(i).fill(null)) : rowCells;
                return (
                  <tr key={k} className="border-b border-gray-100">
                    <td className="py-1.5 px-3 text-left font-semibold whitespace-nowrap">{k}</td>
                    <td className="py-1.5 px-2 text-gray-500">{formatIndian(cohort_count[i])}</td>
                    {display.map((val, j) => (
                      <td key={j} className={`py-1.5 px-2 border border-white/60 ${bandCls(val)}`}>
                        {val == null ? "·" : `${val.toFixed(1)}%`}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 mt-3">
          <span className="inline-flex items-center gap-1.5"><i className="inline-block w-4 h-3 rounded bg-emerald-700" /> &lt; 5% unpaid</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block w-4 h-3 rounded bg-emerald-200" /> 5%–10%</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block w-4 h-3 rounded bg-amber-200" /> 10%–15%</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block w-4 h-3 rounded bg-red-200" /> &ge; 15%</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Overdue (DPD) Tab
// ---------------------------------------------------------------------------
function MisOverdueTab({ d0, d1, asof, lender }) {
  const [scope, setScope] = useState("window");
  const q = useRpmCollMisOverdue({ date_from: d0, date_to: d1, asof, lender });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const d = q.data || {};
  const block = scope === "portfolio" ? (d.portfolio || {}) : (d.window || {});
  const tot = block.total || {};
  const npa = block.npa_75_plus || {};
  const rows = block.rows || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setScope("window")} className={chipBtn(scope === "window")}>
            Selected due window ({d.from}–{d.to})
          </button>
          <button type="button" onClick={() => setScope("portfolio")} className={chipBtn(scope === "portfolio")}>
            Full book due &le; {d.asof}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard label="Unpaid EMI balance" value={fmtCompact(tot.recv_amt)} theme="amber" icon={AlertTriangle}
          subtitle={`${formatIndian(tot.recv_count)} EMIs not fully paid as of ${d.asof}`} />
        <KPICard label="Current outstanding (incl. charges)" value={fmtCompact(tot.outstanding_amt)} theme="blue" icon={IndianRupee}
          subtitle={`Includes ${fmtCompact(tot.charges_amt)} accrued penal / bounce charges`} />
        <KPICard label="75+ DPD unpaid balance" value={fmtCompact(npa.recv_amt)} theme="red" icon={AlertOctagon}
          subtitle={`${formatIndian(npa.recv_count)} loans · ${fmtPct(npa.share_pct)} of unpaid balance`} />
      </div>

      <ChartCard title={`Overdue DPD ageing as of ${d.asof}`} subtitle="Days past due = as-of date minus EMI due date">
        <ResponsiveContainer width="100%" height={270}>
          <BarChart data={rows}>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="bucket" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={moneyAxis} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
            <Legend itemSorter={null} />
            <Bar dataKey="recv_amt" name="Unpaid EMI" fill={RPM.amount} radius={[4, 4, 0, 0]} />
            <Bar dataKey="outstanding_amt" name="Current Outstanding" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">DPD Bucket</th>
              <th className="py-2 px-3">Loans</th>
              <th className="py-2 px-3">Unpaid EMI</th>
              <th className="py-2 px-3">Accrued Charges</th>
              <th className="py-2 px-3">Current Outstanding</th>
              <th className="py-2 px-3">Share (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bucket} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2 px-3 text-left font-medium">{r.bucket}</td>
                <td className="py-2 px-3">{formatIndian(r.recv_count)}</td>
                <td className="py-2 px-3 font-semibold">{formatCurrency(r.recv_amt)}</td>
                <td className="py-2 px-3 text-gray-500">{formatCurrency(r.charges_amt)}</td>
                <td className="py-2 px-3 text-red-700 font-semibold">{formatCurrency(r.outstanding_amt)}</td>
                <td className="py-2 px-3">{fmtPct(r.share_pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. Payments & Mandate Tab
// ---------------------------------------------------------------------------
function MisPaymentsTab({ d0, d1, asof, lender }) {
  const [kind, setKind] = useState("month");
  const q = useRpmCollMisPayments({ kind, date_from: d0, date_to: d1, asof, lender });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const { rows = [], timing_keys = [], mode_keys = [], mandate_statuses = [] } = q.data || {};

  const tot = rows.reduce((a, r) => ({
    amt: a.amt + r.amt,
    paid: a.paid + r.paid_amt,
    due: a.due + (r.mandates?.due || 0),
    ok: a.ok + (r.mandates?.mandate_ok || 0),
    early: a.early + (r.timing?.["Before due date"] || 0) + (r.timing?.["On due date"] || 0),
  }), { amt: 0, paid: 0, due: 0, ok: 0, early: 0 });

  const timingSeriesData = rows.map((r) => {
    const out = { key: r.key };
    for (const k of timing_keys) {
      out[k] = r.paid_amt ? Number(((100 * (r.timing?.[k] || 0)) / r.paid_amt).toFixed(2)) : 0;
    }
    return out;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setKind("month")} className={chipBtn(kind === "month")}>By month</button>
          <button type="button" onClick={() => setKind("day")} className={chipBtn(kind === "day")}>By date</button>
        </div>
        <span className="text-xs text-gray-500">
          Note: RapidMoney tracks eNACH mandate sync status and Easebuzz repayment attempts rather than a separate bank NACH presentment bounce feed.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Collected (EMI)" value={fmtCompact(tot.paid)} theme="green" icon={HandCoins}
          subtitle={`${fmtPct(tot.amt ? 100 * tot.paid / tot.amt : null)} of ${fmtCompact(tot.amt)} due`} />
        <KPICard label="Paid by due date" value={fmtCompact(tot.early)} theme="teal" icon={CalendarCheck}
          subtitle={`${fmtPct(tot.paid ? 100 * tot.early / tot.paid : null)} of collected (before / on due date)`} />
        <KPICard label="Paid late" value={fmtCompact(Math.max(0, tot.paid - tot.early))} theme="amber" icon={CalendarDays}
          subtitle={`${fmtPct(tot.paid ? 100 * Math.max(0, tot.paid - tot.early) / tot.paid : null)} after due date`} />
        <KPICard label="Mandate authorised" value={fmtPct(tot.due ? 100 * tot.ok / tot.due : null)} theme="blue" icon={ShieldCheck}
          subtitle={`${formatIndian(tot.ok)} of ${formatIndian(tot.due)} due loans`} />
      </div>

      {timing_keys.length > 0 && rows.length > 0 && (
        <ClassTable title="Collection timing (₹ collected)" subtitle="When the collected EMI amount was paid, by due period"
          columns={[
            { key: "key", label: "Period", fmt: "text" },
            { key: "paid_amt", label: "Collected", fmt: "lakh" },
            ...timing_keys.map((k) => ({ key: `t:${k}`, label: k, fmt: "lakh", group: "Paid", share: false })),
          ]}
          rows={rows.map((r) => ({ key: r.key, paid_amt: r.paid_amt,
            ...Object.fromEntries(timing_keys.map((k) => [`t:${k}`, r.timing?.[k] || 0])) }))}
          rowKey={(r) => r.key}
          chart={{ x: "key", series: timing_keys.map((k) => `t:${k}`), type: "bar", stacked: true }}
          filename="rpm_collections_mis_timing.xlsx" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Collection timing share (% of collected)" subtitle="Before / on due date vs DPD recovery timing">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={timingSeriesData}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="key" {...AXIS} />
              <YAxis {...AXIS} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => `${v}%`} />
              <Legend itemSorter={null} />
              {timing_keys.map((k) => (
                <Bar key={k} dataKey={k} stackId="t" fill={TIMING_COLORS[k] || "#64748B"} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Payment mode mix (₹)" subtitle="Collected EMI amount by gateway / direct settlement mode">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={rows.map((r) => ({ key: r.key, ...r.mode }))}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="key" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={moneyAxis} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
              <Legend itemSorter={null} />
              {mode_keys.map((k) => (
                <Bar key={k} dataKey={k} stackId="m" fill={MODE_COLORS[k] || "#64748B"} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto space-y-3">
        <h3 className="text-sm font-bold text-gray-800">eNACH Mandate Readiness &amp; Gateway Repayment Attempts</h3>
        <div className="flex flex-wrap gap-2">
          {mandate_statuses.map((ms) => (
            <span key={ms.status} className="px-2.5 py-1 rounded-full bg-gray-100 text-xs font-medium text-gray-700">
              {ms.status}: <b>{formatIndian(ms.count)}</b>
            </span>
          ))}
        </div>
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">{kind === "month" ? "Due month" : "Due date"}</th>
              <th className="py-2 px-2">Due Loans</th>
              <th className="py-2 px-2">Mandate Active</th>
              <th className="py-2 px-2">Auto-debit En.</th>
              <th className="py-2 px-2">Mandate OK %</th>
              <th className="py-2 px-2">Paid Loans</th>
              <th className="py-2 px-2">Initiated Only</th>
              <th className="py-2 px-2">Completed Txns</th>
              <th className="py-2 px-2">Initiated Txns</th>
              <th className="py-2 px-2">Failed Txns</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const m = r.mandates || {};
              return (
                <tr key={r.key} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2 px-3 text-left font-medium">{r.key}</td>
                  <td className="py-2 px-2">{formatIndian(m.due)}</td>
                  <td className="py-2 px-2">{formatIndian(m.mandate_active)}</td>
                  <td className="py-2 px-2">{formatIndian(m.auto_debit_enabled)}</td>
                  <td className="py-2 px-2 font-semibold text-primary-700">{fmtPct(m.mandate_ok_pct)}</td>
                  <td className="py-2 px-2">{formatIndian(m.completed_loans)}</td>
                  <td className="py-2 px-2 text-amber-700">{formatIndian(m.pending_only)}</td>
                  <td className="py-2 px-2">{formatIndian(m.completed_attempts)}</td>
                  <td className="py-2 px-2">{formatIndian(m.initiated_attempts)}</td>
                  <td className="py-2 px-2 text-red-700">{formatIndian(m.failed_attempts)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 8. NPA & Lender Settlement Ledger Tab
// ---------------------------------------------------------------------------
function MisNpaLedgerTab({ asof, lender }) {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.collections_mis.edit");
  const qc = useQueryClient();
  const [month, setMonth] = useState(() => (asof || todayIso()).slice(0, 7));
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState("");

  const q = useRpmCollMisNpa({ month, asof, lender, npa_days: 75 });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const list = d.by_lender || [];
  const ledger = d.ledger || [];

  const handleSave = async (ln, curVal) => {
    const raw = drafts[ln] ?? String((curVal / 1e5).toFixed(2));
    const valRupees = Math.max(0, Math.round((Number(raw) || 0) * 1e5));
    setSaving(ln);
    try {
      await saveRpmNpaLedgerEntry({ month: d.month, lender: ln, val: valRupees });
      toast.success(`Saved settlement ledger for ${ln}`);
      qc.invalidateQueries({ queryKey: ["/rpm/collections/mis/npa"] });
    } catch (e) {
      notifyError(e, "Failed to save ledger entry");
    } finally {
      setSaving("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-3.5 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-gray-800">NPA (75+ DPD) &amp; Lender Settlement Ledger</h3>
          <p className="text-xs text-gray-500">
            Settlement cycles: up to 5th ({d.c1_date}) and 6th–5th ({d.c2_date}). Already-paid entries are persisted locally with full edit audit trail.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-600 font-medium">
          Settlement month:
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value || asof.slice(0, 7))}
            className="border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-gray-700" />
        </label>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Lender</th>
              <th className="py-2 px-2">Cycle 1 Open</th>
              <th className="py-2 px-2">Cycle 1 Payable</th>
              <th className="py-2 px-2">Cycle 2 Open</th>
              <th className="py-2 px-2">Cycle 2 Payable</th>
              <th className="py-2 px-2">Overall Payable</th>
              <th className="py-2 px-2">NPA Recovery ({d.month})</th>
              <th className="py-2 px-2">Already Paid (₹ Lakhs)</th>
              <th className="py-2 px-2">Net Balance</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.lender} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2.5 px-3 text-left font-semibold text-gray-800">{r.lender}</td>
                <td className="py-2.5 px-2">{formatIndian(r.p1.open_count)}</td>
                <td className="py-2.5 px-2 text-red-700 font-semibold">{formatCurrency(r.p1.payable)}</td>
                <td className="py-2.5 px-2">{formatIndian(r.p2.open_count)}</td>
                <td className="py-2.5 px-2 text-amber-700">{formatCurrency(r.p2.payable)}</td>
                <td className="py-2.5 px-2 font-bold">{formatCurrency(r.overall_payable)}</td>
                <td className="py-2.5 px-2 text-emerald-700 font-semibold">{formatCurrency(r.recovery_in_month)}</td>
                <td className="py-2.5 px-2">
                  {canEdit ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.01"
                        value={drafts[r.lender] ?? (r.already_paid / 1e5).toFixed(2)}
                        onChange={(e) => setDrafts((p) => ({ ...p, [r.lender]: e.target.value }))}
                        className="w-24 text-right border border-amber-300 bg-amber-50 rounded px-2 py-1 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        disabled={saving === r.lender}
                        onClick={() => handleSave(r.lender, r.already_paid)}
                        className="p-1.5 rounded bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
                        title="Save entry"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : fmtLakhs(r.already_paid)}
                </td>
                <td className="py-2.5 px-2 font-bold text-gray-900">{formatCurrency(r.net_after_paid)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <h3 className="text-sm font-bold text-gray-800 mb-2">Settlement Ledger History</h3>
        {!ledger.length ? (
          <p className="text-xs text-gray-400 py-4">No settlement entries logged yet for {d.month}.</p>
        ) : (
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-2 px-3">Month</th>
                <th className="py-2 px-3">Lender</th>
                <th className="py-2 px-3 text-right">Amount</th>
                <th className="py-2 px-3">Entered by</th>
                <th className="py-2 px-3">Timestamp (IST)</th>
              </tr>
            </thead>
            <tbody>
              {[...ledger].reverse().map((e) => (
                <tr key={e.id} className="border-b border-gray-100">
                  <td className="py-1.5 px-3 font-medium">{e.month}</td>
                  <td className="py-1.5 px-3">{e.lender}</td>
                  <td className="py-1.5 px-3 text-right font-semibold">{formatCurrency(e.val)}</td>
                  <td className="py-1.5 px-3 text-gray-600">{e.created_by}</td>
                  <td className="py-1.5 px-3 text-gray-500">{e.created_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
