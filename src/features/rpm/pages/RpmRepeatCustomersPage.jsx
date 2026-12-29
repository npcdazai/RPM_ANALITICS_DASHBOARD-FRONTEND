import { useMemo, useState } from "react";
import { Repeat, Users, Send, Timer, IndianRupee, Building2, CalendarDays, Search } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList,
} from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmCustomerRepeat, useRpmRepeatFunnel, useRpmRepeatGap,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

/* Repeat customers (Customers page, second tab) -- the RapidMoney port of
   QuickMoney's "Repeated customer" tab. Anchored on the REPAYMENT: of the
   customers whose loan closed in the dates, how many came back. Opens on the
   last 30 days: on "Today" nobody has had time to come back yet. */

const SHORT = {
  "RULOANS FINANCIAL SERVICES P LTD": "Ruloans",
  "FINTREE FINANCE PRIVATE LIMITED": "Fintree",
  "EMKAY CONSULTANTS LIMITED": "Emkay",
};
const short = (l) => SHORT[l] || l || "—";
const pct = (v) => (v === null || v === undefined ? "—" : `${v}%`);
const num = (v) => (v === null || v === undefined ? "—" : formatIndian(v));
const inr = (v) => (v === null || v === undefined ? "—" : `₹${formatIndian(Math.round(v))}`);
/* Applied again as a share of repaid, rounded like the API's repeat_pct. */
const days = (v) => (v === null || v === undefined ? "—" : `${v} d`);
const fmtDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN",
  { weekday: "short", day: "2-digit", month: "short", year: "numeric" });

const TH = "py-2 pr-4 font-medium";
const TD = "py-2 pr-4";

export default function RpmRepeatCustomersPage() {
  const rpmF = useRpmFilter("Last 30 days");
  const { filter } = rpmF;
  const q = useRpmCustomerRepeat(filter);
  const funnel = useRpmRepeatFunnel(filter);
  const gap = useRpmRepeatGap(filter);
  const [search, setSearch] = useState("");

  const d = q.data || {};
  const k = d.kpis || {};
  const custRows = useMemo(() => {
    const rows = d.customers || [];
    const s = search.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => [r.customer_id, r.loan_number, r.lender, r.new_lender]
      .some((v) => (v || "").toLowerCase().includes(s)));
  }, [d.customers, search]);

  const bar = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/customers/repeat", "/rpm/funnel/repeat", "/rpm/funnel/repeat-gap"]} />
    </div>
  );

  if (q.isPending) return <div className="space-y-6"><h1 className="page-title">Repeat Customers</h1>{bar}<LoadingSpinner /></div>;
  if (q.isError && !q.data) {
    return <div className="space-y-6"><h1 className="page-title">Repeat Customers</h1>{bar}
      <ErrorState error={q.error} onRetry={q.refetch} /></div>;
  }

  const stages = funnel.data?.stages || [];
  const gapRows = gap.data || [];
  const total = d.total || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Repeat Customers</h1>
        <p className="text-sm text-gray-500 mt-1">Of the customers who repaid, how many took a loan again?</p>
      </div>
      {bar}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
        <KPICard label="Customers Repaid" value={num(k.repaid)} theme="blue" icon={Users}
                 subtitle="loan closed (fully repaid) in the dates" />
        <KPICard label="Took a Loan Again" value={num(k.repeated)} theme="green" icon={Repeat}
                 subtitle={`${pct(k.repeat_pct)} of repaid customers`} />
        <KPICard label="Applied Again" value={num(k.applied_again)} theme="navy" icon={Send}
                 subtitle={`${pct(k.applied_again_pct)} · incl. not yet disbursed`} />
        <KPICard label="Avg Days to New Loan" value={k.avg_days ?? "—"} theme="light-blue" icon={Timer}
                 subtitle="repayment → next disbursal" />
        <KPICard label="New Loans Disbursed" value={fmtCompact(k.new_amount || 0)} theme="purple" icon={IndianRupee}
                 subtitle="to customers who came back" />
      </div>

      <SectionHeader icon={CalendarDays} title="Day-wise: Repaid vs Repeated" />
      <ChartCard title="By repayment date"
                 subtitle="Repaid = distinct customers whose loan closed that day. Repeated = of those, customers with a NEW loan disbursed after that repayment (any lender, up to now). Recent days can still grow.">
        <ClassTable maxHeight="480px"
          columns={[
            { key: "date", label: "Date (repayment)", fmt: "text", render: (r) => (r.date === "Total" ? "Total" : fmtDay(r.date)) },
            { key: "repaid", label: "Repaid", fmt: "int", total: () => total.repaid },
            { key: "repeated", label: "Repeated", fmt: "int", total: () => total.repeated },
            { key: "repeat_pct", label: "Repeat %", fmt: "pct", total: () => total.repeat_pct },
            { key: "applied_again", label: "Applied again", fmt: "int", total: () => total.applied_again,
              pctOf: "repaid", pctLabel: "Applied again %" },
            { key: "repaid_amount", label: "Amount repaid", fmt: "amt", total: () => total.repaid_amount },
            { key: "new_amount", label: "New loan ₹", fmt: "amt", total: () => total.new_amount },
            { key: "avg_days", label: "Avg days to new loan", fmt: "dec", total: () => total.avg_days, render: (r) => days(r.avg_days) },
          ]}
          rows={d.days || []} rowKey={(r) => r.date} loading={q.isPending} error={q.error}
          chart={{ x: "date", series: ["repaid", "repeated", "applied_again"], type: "line" }}
          empty="No loans were repaid in these dates." />
        <p className="text-xs text-gray-500 mt-2">
          The Total counts each customer once (their first repayment in the dates), so it can be lower than the sum of the days.
        </p>
      </ChartCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ClassTable title="By lender of the repaid loan"
          subtitle="…with the same lender = the new loan came from the lender they repaid · Overall row from the server"
          totalRow={false}
          columns={[
            { key: "lender", label: "Lender", fmt: "text", render: (r) => (r.lender === "Overall"
              ? <strong>Overall</strong> : short(r.lender)) },
            { key: "repaid", label: "Repaid", fmt: "int" },
            { key: "repeated", label: "Repeated", fmt: "int" },
            { key: "repeat_pct", label: "Repeat %", fmt: "pct" },
            { key: "same_lender", label: "…with the same lender", fmt: "int" },
            { key: "same_lender_pct", label: "Same lender %", fmt: "pct" },
          ]}
          rows={d.by_lender || []} rowKey={(r) => r.lender} loading={q.isPending} error={q.error} />

        <ChartCard title="How soon they come back" subtitle="repeat customers by days from first repayment to the next application">
          {gap.isError && !gap.data ? <ErrorState error={gap.error} onRetry={gap.refetch} /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={gapRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="band" {...AXIS} />
                <YAxis {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Customers"]} />
                <Bar dataKey="customers" fill={RPM.disbursals} radius={[6, 6, 0, 0]}>
                  <LabelList dataKey="pct" position="top" formatter={(v) => `${v ?? 0}%`} style={{ fontSize: 11 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <SectionHeader icon={Repeat} title="Applied Again — How Far They Got" />
      <ChartCard title="Repeat funnel" subtitle="each stage counts customers who reached it or went further">
        {funnel.isError && !funnel.data ? <ErrorState error={funnel.error} onRetry={funnel.refetch} /> : (
          <div>
            <ClassTable totalRow={false}
              columns={[
                { key: "stage", label: "Stage", fmt: "text" },
                { key: "customers", label: "Customers", fmt: "int" },
                { key: "pct_of_repaid", label: "% of repaid", fmt: "pct" },
                { key: "drop_from_previous", label: "Drop from previous", fmt: "int" },
                { key: "drop_pct", label: "Drop %", fmt: "pct" },
                { key: "note", label: "Meaning", fmt: "text" },
              ]}
              rows={stages} rowKey={(r) => r.stage} loading={funnel.isPending} error={funnel.error} />
            <p className="text-xs text-gray-500 mt-2">
              Not lender-filtered: a customer can repay one lender and come back through another.
              Anchored on each customer&apos;s first repayment in the dates.
            </p>
          </div>
        )}
      </ChartCard>

      <SectionHeader icon={Building2} title="Repaid Customers" />
      <ChartCard title={`One row per customer, newest repayment first`}
                 subtitle={`${formatIndian(d.customers_total || 0)} customers${(d.customers_total || 0) > (d.customers_limit || 0) ? ` · latest ${formatIndian(d.customers_limit)} shown` : ""}`}>
        <div className="flex items-center gap-2 mb-3 max-w-sm">
          <Search className="w-4 h-4 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer, loan or lender"
                 className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm" />
        </div>
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className={TH}>Customer</th>
                <th className={TH}>Loan</th>
                <th className={TH}>Lender</th>
                <th className={TH}>Repaid</th>
                <th className={`${TH} text-right`}>Repaid ₹</th>
                <th className={TH}>Repeated</th>
                <th className={TH}>New loan</th>
                <th className={`${TH} text-right`}>New loan ₹</th>
                <th className={TH}>New lender</th>
                <th className={`${TH} text-right`}>Days</th>
              </tr>
            </thead>
            <tbody>
              {custRows.map((r) => (
                <tr key={`${r.customer_id}-${r.loan_number}`} className="border-b border-gray-100">
                  <td className={TD}>{r.customer_id}</td>
                  <td className={TD}>{r.loan_number || "—"}</td>
                  <td className={TD}>{short(r.lender)}</td>
                  <td className={TD}>{r.repaid_at}</td>
                  <td className={`${TD} text-right`}>{inr(r.repaid_amount)}</td>
                  <td className={TD}>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${r.repeated ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {r.repeated ? "Yes" : "No"}
                    </span>
                  </td>
                  <td className={TD}>{r.new_loan_at || "—"}</td>
                  <td className={`${TD} text-right`}>{inr(r.new_amount)}</td>
                  <td className={TD}>{r.new_lender ? short(r.new_lender) : "—"}</td>
                  <td className={`${TD} text-right`}>{days(r.days)}</td>
                </tr>
              ))}
              {!custRows.length && (
                <tr><td className="py-3 text-gray-500" colSpan={10}>No customers match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
