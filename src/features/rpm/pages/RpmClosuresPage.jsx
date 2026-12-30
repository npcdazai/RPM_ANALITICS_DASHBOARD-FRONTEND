import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarClock, Repeat, UserPlus, Wallet } from "lucide-react";
import { fmtCompact, formatIndian } from "@/lib/format";
import { TOOLTIP_STYLE } from "@/constants/charts";
import KPICard from "@/components/common/KPICard";
import ChartCard from "@/components/ChartCard";
import InfoTip from "@/components/InfoTip";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import ClassTable from "@/features/rpm/components/ClassTable";
import { SegControl } from "@/features/rpm/components/RpmPeriodView";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmClosures, useRpmClosuresList } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { shortLender } from "@/features/rpm/lib/cohortPay";
import { AXIS, GRID, RPM } from "@/features/rpm/theme";

const day = (s) => new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
const SPLIT = [
  { key: "n", label: "Loans closing", fmt: "int" }, { key: "fresh", label: "Fresh", fmt: "int", pctOf: "n" },
  { key: "repeat", label: "Repeat", fmt: "int", pctOf: "n" }, { key: "amount", label: "Loan amount", fmt: "amt" },
  { key: "emi", label: "To be paid", fmt: "amt" },
];

/** Loans that fall due next, day by day: the customers to bring back for the next loan. */
export default function RpmClosuresPage() {
  const rpmF = useRpmFilter();
  const { user } = useAuth();
  const [days, setDays] = useState("30");
  const [picked, setPicked] = useState(null);
  const q = useRpmClosures(Number(days), rpmF.filter);
  const d = q.data;
  const t = d?.total;
  const canList = hasPermission(user, "dash.leads");
  const list = useRpmClosuresList(canList ? picked : null, rpmF.filter);
  const st = { loading: q.isPending, error: q.error };
  const lenders = (d?.lenders || []).map((l) => ({ key: `l:${l}`, label: shortLender(l), hint: l, fmt: "int", group: "By lender" }));
  const rows = d?.by_day;
  const soon = (rows || []).slice(0, 7).reduce((a, r) => a + r.n, 0);

  return (
    <ReportPage title="Upcoming closures" q={q} rpmF={rpmF} dates={false}
      endpoints={["/rpm/closures/upcoming"]}
      intro="Loans that fall due next, day by day. Once these customers pay, they are ready for the next loan.">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-gray-600">Next</span>
        <SegControl value={days} onChange={(v) => { setDays(v); setPicked(null); }}
          options={[["7", "7 days"], ["15", "15 days"], ["30", "30 days"], ["60", "60 days"]]} />
        <InfoTip>Every loan has one EMI, so its due date is also its closing date. Overdue loans are not here; they are on the Collections pages.</InfoTip>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label={`Loans closing in ${days} days`} icon={CalendarClock} theme="purple" loading={!d} value={formatIndian(t?.n)}
          subtitle={`${formatIndian(soon)} on the first 7 due days`} />
        <KPICard label="Fresh customers" icon={UserPlus} theme="green" loading={!d} value={formatIndian(t?.fresh)} subtitle="paying back their first loan" />
        <KPICard label="Repeat customers" icon={Repeat} theme="blue" loading={!d} value={formatIndian(t?.repeat)} subtitle="have borrowed before" />
        <KPICard label="To be paid" icon={Wallet} theme="amber" loading={!d} value={fmtCompact(t?.emi)} subtitle={`loan amount ${fmtCompact(t?.amount)}`} />
      </div>

      {rows?.length > 0 && (
        <ChartCard title="Loans closing per day" subtitle={canList ? "Click a day to see its customers" : ""}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={rows} onClick={(e) => canList && e?.activeLabel && setPicked(e.activeLabel)}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="day" {...AXIS} tickFormatter={(s) => day(s).slice(5)} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE} labelFormatter={day} formatter={(v, n) => [formatIndian(v), n]} />
              <Legend itemSorter={null} />
              <Bar dataKey="fresh" name="Fresh" stackId="a" fill={RPM.applications} />
              <Bar dataKey="repeat" name="Repeat" stackId="a" fill={RPM.disbursals} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {picked && canList && (
        <ClassTable title={`Customers whose loan closes on ${day(picked)}`} totalRow={false} maxHeight={480}
          subtitle={list.data ? `${formatIndian(list.data.rows.length)} loans. Mobile numbers are masked; use the customer ID for campaigns.` : ""}
          loading={list.isPending || list.isPlaceholderData} error={list.error} rows={list.isPlaceholderData ? null : list.data?.rows}
          rowKey={(r) => r.loan_number} filename={`closures_${picked}.xlsx`}
          columns={[
            { key: "customer_id", label: "Customer ID", fmt: "text" }, { key: "loan_number", label: "Loan", fmt: "text" },
            { key: "mobile", label: "Mobile", fmt: "text" }, { key: "lender", label: "Lender", fmt: "text" },
            { key: "lead_type", label: "Brought by", fmt: "text" }, { key: "source", label: "Source", fmt: "text" },
            { key: "disbursed_on", label: "Disbursed", fmt: "date" }, { key: "loan_amount", label: "Loan amount", fmt: "rupee" },
            { key: "to_pay", label: "To be paid", fmt: "rupee" }, { key: "loans_taken", label: "Loans taken", fmt: "int" },
          ]} />
      )}

      <ClassTable title="Day by day" {...st} rows={rows} rowKey={(r) => r.day} maxHeight={560} filename="closures_by_day.xlsx"
        onRowClick={canList ? (r) => setPicked(r.day) : undefined}
        columns={[{ key: "day", label: "Closing on", fmt: "date", render: (r) => day(r.day) }, ...SPLIT, ...lenders]} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ClassTable title="In-house or channel partner" {...st} rows={d?.by_lead_type} rowKey={(r) => r.lead_type}
          columns={[{ key: "lead_type", label: "Brought by", fmt: "text" }, ...SPLIT.slice(0, 4)]} />
        <ClassTable title="By lender" {...st} rows={d?.by_lender} rowKey={(r) => r.lender}
          columns={[{ key: "lender", label: "Lender", fmt: "text" }, ...SPLIT.slice(0, 4)]} />
      </div>
      <ClassTable title="By source" subtitle="The 40 largest" {...st} rows={d?.by_source} rowKey={(r) => r.source} maxHeight={480}
        columns={[{ key: "source", label: "Source", fmt: "text" }, ...SPLIT]} />
    </ReportPage>
  );
}
