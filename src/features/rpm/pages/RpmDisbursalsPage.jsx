import { Banknote, Users, Hourglass, Scissors, TrendingUp, Landmark } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Cell, LabelList,
} from "recharts";
import { formatIndian, fmtCompact, formatRupees } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmDisbursalSummary, useRpmDisbursalTicketBands,
  useRpmDisbursalBanks, useRpmDisbursalDaily, useRpmSentToLender,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";
import { BacklogTable, TurnaroundTable } from "@/features/rpm/components/InsightTables";
import { isoToday } from "@/features/rpm/lib/dates";

export default function RpmDisbursalsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const sum = useRpmDisbursalSummary(filter);
  const bands = useRpmDisbursalTicketBands(filter);
  const banks = useRpmDisbursalBanks(filter);
  const daily = useRpmDisbursalDaily(filter);
  const sentQ = useRpmSentToLender(filter);

  if (sum.isPending) return <LoadingSpinner />;
  if (sum.isError && !sum.data) return <ErrorState error={sum.error} onRetry={sum.refetch} />;

  const s = sum.data || {};
  const sent = sentQ.data?.today;
  const coversToday = !filter.dateTo || filter.dateTo >= isoToday();
  const bandRows = bands.data || [];
  const bankRows = banks.data || [];
  const dayRows = daily.data || [];
  const topBand = bandRows.reduce((t, b) => (t === null || b.disbursals > t.disbursals ? b : t), null);

  return (
    <div className="space-y-6">
      <h1 className="page-title">Disbursal Overview</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={sum.lastUpdated} onRefresh={sum.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/disbursals/banks", "/rpm/disbursals/daily", "/rpm/disbursals/summary", "/rpm/disbursals/ticket-bands", "/rpm/disbursals/turnaround"]} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <KPICard label="Disbursals" value={formatIndian(s.disbursals)} theme="navy" icon={Banknote}
                 subtitle={`${formatIndian(s.borrowers)} borrowers`} />
        <KPICard label="Gross" value={fmtCompact(s.gross)} theme="green" icon={Banknote}
                 subtitle="sanctioned" />
        <KPICard label="Net to Customer" value={fmtCompact(s.net)} theme="light-blue" icon={Users}
                 subtitle="after deductions" />
        <KPICard label="Deductions" value={fmtCompact(s.deductions)} theme="amber" icon={Scissors}
                 subtitle={`${s.deduction_pct ?? 0}% taken at source`} />
        <KPICard label="Avg Ticket" value={formatRupees(s.avg_ticket)} theme="blue" icon={TrendingUp}
                 subtitle={`max ${formatRupees(s.max_ticket)}`} />
        <KPICard label="Ready for disbursement" value={formatIndian(s.pending)} theme="orange" icon={Hourglass}
                 subtitle={`${fmtCompact(s.pending_amount)} principal · approved, agreement done, money not sent · as of now`} />
      </div>

      {coversToday && sent?.sent > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          <strong>Today is still filling in.</strong> Lenders have accepted {formatIndian(sent.sent)} payouts today
          ({fmtCompact(sent.amount)}); {formatIndian(sent.confirmed)} of them have a disbursal date so far. The rest
          are added to the figures above when the date arrives, usually today or tomorrow.
        </div>
      )}

      <SectionHeader icon={TrendingUp} title="Daily Disbursals" />
      <ChartCard title="Volume and value" subtitle={`${dayRows.length} days · gross vs net`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={dayRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE}
                     formatter={(v, n) => [n === "Disbursals" ? formatIndian(v) : fmtCompact(v), n]} />
            <Legend itemSorter={null} />
            <Bar yAxisId="r" dataKey="gross" name="Gross" fill={RPM.applications} />
            <Bar yAxisId="r" dataKey="net" name="Net to customer" fill={RPM.disbursals} />
            <Line yAxisId="l" type="monotone" dataKey="disbursals" name="Disbursals"
                  stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Landmark} title="Ticket Size & Destination" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Ticket size"
                   subtitle={topBand ? `Most common: ${topBand.band} (${topBand.pct}%)` : ""}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={bandRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="band" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE}
                       formatter={(v, n, p) => [`${formatIndian(v)} · ${fmtCompact(p.payload.amount)}`, "Disbursals"]} />
              <Bar dataKey="disbursals" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => (v ? `${v}%` : "")}
                           style={{ fontSize: 11 }} />
                {bandRows.map((b) => (
                  <Cell key={b.band}
                        fill={b.band === topBand?.band ? RPM.disbursals : RPM.applications} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ClassTable title="Destination banks"
          subtitle="Where the money lands — a bank that starts failing shows here first"
          columns={[
            { key: "bank", label: "Bank", fmt: "text" },
            { key: "disbursals", label: "Disbursals", fmt: "int", share: true, shareLabel: "Share" },
            { key: "amount", label: "Amount", fmt: "lakh" },
          ]}
          rows={bankRows} rowKey={(r) => r.bank} loading={banks.isPending} error={banks.error}
          empty="No disbursals in this range." />
      </div>

      <SectionHeader icon={Hourglass} title="Speed & Backlog" />
      <TurnaroundTable filter={filter} />
      <BacklogTable filter={filter} />

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          A disbursal counts when the disbursement row is <strong>completed</strong> and its loan
          reached a funded state. <strong>Gross</strong> is sanctioned, <strong>net</strong> is what
          reached the customer, and the gap is fees taken at source. <strong>Ready for
          disbursement</strong> counts loans whose status is <code className="mx-1">ready_for_disbursement</code>
          (lender approved, agreement done, money not sent yet), with their principal. It is a position as of
          now, not filtered by the dates above.
          <br /><br />
          <strong>Time to disbursal</strong> is in whole days. The database stores only the date of a
          disbursal (every one is stamped 5:30 AM), so hours cannot be measured until the real payout time is
          stored.
        </p>
      </ChartCard>
    </div>
  );
}
