import { useState } from "react";
import { Layers, Repeat, Users, Wallet } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmBiCohorts } from "@/features/rpm/api";
import { biStateWithShared, mergeSharedIntoBi, useEnterpriseFilter, useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import RpmBiFilterBar from "@/features/rpm/components/RpmBiFilterBar";

const OFFSETS = ["M+0", "M+1", "M+2", "M+3", "M+4", "M+5", "M+6"];

function heatBg(pct) {
  if (pct == null) return "bg-gray-50 text-gray-300";
  if (pct >= 80) return "bg-primary-800 text-white";
  if (pct >= 40) return "bg-primary-600 text-white";
  if (pct >= 15) return "bg-primary-400 text-primary-950";
  if (pct >= 5) return "bg-primary-200 text-primary-900";
  if (pct > 0) return "bg-primary-50 text-primary-800";
  return "bg-gray-50 text-gray-400";
}

export default function RpmCohortsPage() {
  const fState = useEnterpriseFilter("All time");
  /* Round 2: dates, Lender and Channel come from the shared bar (URL +
     localStorage); the enterprise panel keeps the other slices. */
  const rpmF = useRpmFilter("All time", { fromStorage: false });
  const biFilter = mergeSharedIntoBi(fState.filter, rpmF.filter);
  const biState = biStateWithShared(fState, rpmF);
  const [anchor, setAnchor] = useState("first_disbursal");
  const [months, setMonths] = useState(8);
  const q = useRpmBiCohorts(anchor, biFilter, months);

  if (q.isPending && !q.data) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const cohorts = q.data?.cohorts || [];
  const totalCohortMembers = cohorts.reduce((a, c) => a + (c.cohort_size || 0), 0);
  const totalConverted = cohorts.reduce((a, c) => a + (c.converted_borrowers || 0), 0);
  const totalGross = cohorts.reduce((a, c) => a + (c.total_gross || 0), 0);
  const repeatCohorts = cohorts.filter((c) => c.repeat_borrowers != null);
  const totalRepeat = repeatCohorts.reduce((a, c) => a + (c.repeat_borrowers || 0), 0);
  const overallRepeatPct = totalConverted ? ((100 * totalRepeat) / totalConverted).toFixed(1) : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Cohort &amp; Retention Analysis</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Longitudinal borrower progression anchored strictly by {anchor === "first_disbursal" ? "first funded disbursal month" : "user registration month"}
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      <RpmFilterBar f={rpmF} endpoints={["/rpm/bi/cohorts"]} />

      <RpmBiFilterBar
        sharedFilter
        state={biState}
        scope="cohorts"
        showCompare={false}
        rightExtra={
          <div className="flex items-center gap-2">
            <select
              value={anchor}
              onChange={(e) => setAnchor(e.target.value)}
              className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-sm"
            >
              <option value="first_disbursal">Anchor: First Disbursal Month</option>
              <option value="registration">Anchor: Signup Registration Month</option>
            </select>
            <select
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm"
            >
              <option value={6}>6 Months</option>
              <option value={8}>8 Months</option>
              <option value={12}>12 Months</option>
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Total Cohort Members" value={formatIndian(totalCohortMembers)} theme="blue" icon={Users}
          subtitle={`Across ${cohorts.length} monthly cohorts`} />
        <KPICard label="Converted Borrowers" value={formatIndian(totalConverted)} theme="green" icon={Layers}
          subtitle={`${totalCohortMembers ? ((100 * totalConverted) / totalCohortMembers).toFixed(1) : 0}% reached funded loan`} />
        <KPICard
          label="Repeat Borrowers (2+ Loans)"
          value={anchor === "first_disbursal" ? formatIndian(totalRepeat) : "See 1st Disbursal"}
          theme="navy"
          icon={Repeat}
          subtitle={anchor === "first_disbursal" ? `${overallRepeatPct}% took multiple loans` : "Switch anchor for repeat rate"}
        />
        <KPICard label="Cumulative Gross Volume" value={fmtCompact(totalGross)} theme="amber" icon={Wallet}
          subtitle="Lifetime funded principal from shown cohorts" />
      </div>

      <SectionHeader icon={Layers} title="Monthly Retention & Activity Matrix" />
      <ChartCard
        title="Cohort activity by month offset (M+0 = anchor month)"
        subtitle="% of cohort taking >=1 funded loan in each subsequent month"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-3 font-semibold">Cohort</th>
                <th className="py-2 pr-3 text-right font-semibold">Size</th>
                <th className="py-2 pr-3 text-right font-semibold">Loans/User</th>
                <th className="py-2 pr-3 text-right font-semibold">Gross</th>
                {OFFSETS.map((m) => (
                  <th key={m} className="py-2 px-1.5 text-center font-semibold">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cohorts.map((c) => (
                <tr key={c.cohort} className="border-b border-gray-100">
                  <td className="py-2 pr-3 font-semibold text-gray-800">{c.cohort}</td>
                  <td className="py-2 pr-3 text-right font-mono">{formatIndian(c.cohort_size)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{c.avg_loans_per_borrower}</td>
                  <td className="py-2 pr-3 text-right font-mono">{fmtCompact(c.total_gross)}</td>
                  {OFFSETS.map((m) => {
                    const cell = c.retention?.[m];
                    return (
                      <td key={m} className="py-1.5 px-1">
                        <div
                          title={cell ? `${formatIndian(cell.active)} borrowers (${cell.pct}%)` : "Not yet elapsed / 0"}
                          className={`rounded-lg py-1.5 px-2 text-center font-semibold ${heatBg(cell?.pct)}`}
                        >
                          {cell ? `${cell.pct}%` : "—"}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <SectionHeader icon={Repeat} title="Cohort Scale & Volume Comparison" />
      <ChartCard title="Cohort size vs cumulative gross disbursed" subtitle="Anchored cohorts compared side by side">
        <ResponsiveContainer width="100%" height={310}>
          <ComposedChart data={cohorts} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="cohort" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} tickFormatter={formatIndian} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} tickFormatter={moneyAxis} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [n === "Gross Volume" ? fmtCompact(v) : formatIndian(v), n]} />
            <Legend itemSorter={null} />
            <Bar yAxisId="l" dataKey="cohort_size" name="Cohort Size" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="converted_borrowers" name="Borrowers" fill={RPM.disbursals} />
            <Line yAxisId="r" type="monotone" dataKey="total_gross" name="Gross Volume" stroke={RPM.amount} strokeWidth={2.2} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
