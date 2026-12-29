import { Users, Repeat, Wallet, Languages } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell, LabelList,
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
  useRpmCustomerSummary, useRpmCustomerRepeatBands,
  useRpmCustomerNewVsReturning, useRpmCustomerProfile,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";
import { SegmentTables } from "@/features/rpm/components/InsightTables";

/* Repeat bands run light to dark: the deeper the green, the more loyal the
   cohort. A first loan is a trial; the fifth is the business working. */
const BAND_COLOUR = ["#D3E8A8", "#A8D96C", "#7DC400", "#4FA413", "#258A20"];

export default function RpmCustomersPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const sum = useRpmCustomerSummary(filter);
  const bands = useRpmCustomerRepeatBands(filter);
  const nvr = useRpmCustomerNewVsReturning(filter);
  const profile = useRpmCustomerProfile(filter);

  if (sum.isPending) return <LoadingSpinner />;
  if (sum.isError && !sum.data) return <ErrorState error={sum.error} onRetry={sum.refetch} />;

  const s = sum.data || {};
  const bandRows = bands.data || [];
  const dayRows = nvr.data || [];
  const p = profile.data || {};
  const langRows = p.languages || [];
  const loyal = bandRows.filter((b) => b.band !== "1 loan");
  const loyalPct = loyal.reduce((n, b) => n + (b.pct || 0), 0).toFixed(1);

  return (
    <div className="space-y-6">
      <h1 className="page-title">Customer Analytics</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={sum.lastUpdated} onRefresh={sum.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/customers/new-vs-returning", "/rpm/customers/profile", "/rpm/customers/repeat-bands", "/rpm/customers/segments", "/rpm/customers/summary"]} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
        <KPICard label="Customers" value={formatIndian(s.customers)} theme="blue" icon={Users}
                 subtitle={`${formatIndian(s.applications)} applications`} />
        <KPICard label="Borrowers" value={formatIndian(s.borrowers)} theme="green" icon={Wallet}
                 subtitle={`${formatIndian(s.funded_loans)} funded loans`} />
        <KPICard label="Repeat Borrowers" value={formatIndian(s.repeat_borrowers)} theme="navy"
                 icon={Repeat} subtitle={`${s.repeat_pct ?? 0}% took more than one`} />
        <KPICard label="Loans per Borrower" value={s.avg_loans_per_borrower ?? 0} theme="light-blue"
                 icon={Repeat} subtitle="in this window" />
        <KPICard label="Loyal Base" value={`${loyalPct}%`} theme="purple" icon={Users}
                 subtitle="2+ loans, all time" />
      </div>

      <SectionHeader icon={Repeat} title="Repeat Behaviour" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Borrowers by loans taken"
                   subtitle="All time — repeat behaviour is life-to-date, not a property of the window">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={bandRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="band" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE}
                       formatter={(v, n, x) => [`${formatIndian(v)} customers · ${fmtCompact(x.payload.outstanding)} outstanding`, "Borrowers"]} />
              <Bar dataKey="customers" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => `${v}%`} style={{ fontSize: 11 }} />
                {bandRows.map((b, i) => <Cell key={b.band} fill={BAND_COLOUR[i]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="New vs returning borrowers" subtitle={`${dayRows.length} days · by first funded loan`}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dayRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="day" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), n]} />
              <Legend />
              <Bar dataKey="new" name="First loan" stackId="b" fill={RPM.applications} />
              <Bar dataKey="returning" name="Returning" stackId="b" fill={RPM.disbursals} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <SectionHeader icon={Wallet} title="Who Borrows" />
      <SegmentTables filter={filter} />

      <SectionHeader icon={Languages} title="Who They Are" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ClassTable title="Profile completion" subtitle={`${formatIndian(p.users)} users registered in range`}
          columns={[
            { key: "band", label: "Completion", fmt: "text" },
            { key: "users", label: "Users", fmt: "int", share: true, shareLabel: "Share" },
          ]}
          rows={p.completion || []} rowKey={(r) => r.band} loading={profile.isPending} error={profile.error} />

        <ClassTable title="Preferred language"
          subtitle={`${formatIndian(p.language_declared)} of ${formatIndian(p.users)} declared one`}
          columns={[
            { key: "language", label: "Language", fmt: "text" },
            { key: "users", label: "Users", fmt: "int", share: true, shareLabel: "Share of declared" },
          ]}
          rows={langRows} rowKey={(r) => r.language} loading={profile.isPending} error={profile.error}
          empty="Nobody declared a language in this range." />
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          A <strong>borrower</strong> is a customer with at least one funded loan; <strong>repeat</strong>
          means more than one. The repeat bands are <strong>all time</strong> on purpose — windowing them
          would call a long-standing customer a first-timer because their earlier loans fall outside the
          dates — and &ldquo;first loan&rdquo; in the daily split is judged against the customer&apos;s whole
          history, so someone who borrowed last year counts as returning today. Language is normalised for
          case, since the column stores &ldquo;english&rdquo; and &ldquo;English&rdquo; separately.
          <br /><br />
          <strong>Employment and income</strong> are the customer&apos;s own answers at KYC. The loan
          application&apos;s own fields hold one default value for everyone, so they are not used.{" "}
          <strong>CRIF score</strong> is the borrower&apos;s latest check; CIBIL returns an error for every
          request, so no CIBIL score exists.
        </p>
      </ChartCard>
    </div>
  );
}
