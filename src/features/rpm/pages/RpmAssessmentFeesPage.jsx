import { IndianRupee, Receipt, TrendingUp, Users, Building2, Repeat, CreditCard, Handshake, PiggyBank } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, Cell, LabelList,
} from "recharts";
import { formatIndian, fmtCompact, formatRupees } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmAfSummary, useRpmAfByLender,
  useRpmAfDaily, useRpmAfByPlatform, useRpmAfRepeatBands, useRpmEconomics,
} from "@/features/rpm/api";
import { daysBefore, isoToday } from "@/features/rpm/lib/dates";
import { hasAnyPermission, useAuth } from "@/features/auth/AuthContext";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

export default function RpmAssessmentFeesPage() {
  const { user } = useAuth();
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const sum = useRpmAfSummary(filter);
  const byLender = useRpmAfByLender(filter);
  const daily = useRpmAfDaily(filter);
  const plat = useRpmAfByPlatform(filter);
  const repeat = useRpmAfRepeatBands(filter);
  /* Partner share / retained and the price mix come from Economics (the AF
     endpoints carry neither). Economics is lender- but not channel-filtered. */
  const econ = useRpmEconomics({ date_from: filter.dateFrom || undefined, date_to: filter.dateTo || undefined,
    lender: filter.lender || undefined }, { enabled: hasAnyPermission(user, ["dash.economics", "dash.forecast", "dash.fees", "dash.af"]) });
  // Today vs yesterday: the same daily endpoint over the last two days.
  const today = isoToday();
  const yday = daysBefore(today, 1);
  const tvy = useRpmAfDaily({ dateFrom: yday, dateTo: today, lender: filter.lender, channel: filter.channel });

  if (sum.isPending) return <LoadingSpinner />;
  if (sum.isError && !sum.data)
    return <ErrorState error={sum.error} onRetry={sum.refetch} />;

  const s = sum.data || {};
  const lenderRows = byLender.data || [];
  const dailyRows = daily.data || [];
  const platformRows = plat.data?.platforms || [];
  const sourcingRows = plat.data?.sourcing || [];
  const repeatRows = repeat.data || [];
  const es = econ.data?.summary || null;
  const aw = econ.data?.af_window || null;
  const partnerShare = aw?.partner_share ?? es?.partner_payouts;
  const retained = es && partnerShare != null && es.af_net_revenue != null ? es.af_net_revenue - partnerShare : null;
  const tiers = econ.data?.af_price_tiers || [];
  const tvyRows = (() => {
    const by = Object.fromEntries((tvy.data || []).map((r) => [String(r.day).slice(0, 10), r]));
    return [["Today", today], ["Yesterday", yday]].map(([label, day]) => ({
      label, day, payments: by[day]?.payments ?? 0, amount: by[day]?.amount ?? 0,
    }));
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Assessment Fees</h1>
        <p className="text-sm text-gray-500 mt-1">
          Fees actually collected — every record in the assessment fee report is a completed payment
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={sum.lastUpdated} onRefresh={sum.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/af/by-lender", "/rpm/af/by-platform", "/rpm/af/daily", "/rpm/af/repeat-bands", "/rpm/af/summary"]} />
      </div>

      <div className="kpi-grid kpi-grid--thirds">
        <KPICard
          label="Fee Collected"
          value={fmtCompact(s.total_amount)}
          theme="green"
          icon={IndianRupee}
          subtitle="actually collected (completed payments)"
        />
        <KPICard
          label="Payments"
          value={formatIndian(s.payments)}
          theme="blue"
          icon={Receipt}
          subtitle="completed fee transactions"
        />
        <KPICard
          label="Average Fee"
          value={formatRupees(s.avg_fee)}
          theme="amber"
          icon={TrendingUp}
          subtitle="per completed payment"
        />
        <KPICard
          label="Distinct Customers"
          value={formatIndian(s.customers)}
          theme="purple"
          icon={Users}
          subtitle="unique customer_id"
        />
        {es && partnerShare != null && (
          <KPICard
            label="Partner AF share"
            value={fmtCompact(partnerShare)}
            theme="orange"
            icon={Handshake}
            subtitle={`owed to channel partners${aw?.windows_days?.length ? ` · AF paid within ${aw.windows_days.join("/")} days of the lead` : ""} · not channel-filtered`}
          />
        )}
        {retained != null && (
          <KPICard
            label="AF retained (net of GST)"
            value={fmtCompact(retained)}
            theme="green"
            icon={PiggyBank}
            subtitle={`AF net revenue ${fmtCompact(es.af_net_revenue)} − partner share · not channel-filtered`}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ClassTable title="Today vs yesterday" subtitle="Fees collected, same filters"
          totalRow={false}
          columns={[
            { key: "label", label: "Day", fmt: "text" },
            { key: "day", label: "Date", fmt: "text" },
            { key: "payments", label: "Payments", fmt: "int" },
            { key: "amount", label: "Amount", fmt: "amt" },
          ]}
          rows={tvy.isPending ? null : tvyRows} loading={tvy.isPending} error={tvy.error}
          rowKey={(r) => r.label}
          note={tvyRows[1].payments ? `Today is ${((100 * tvyRows[0].payments) / tvyRows[1].payments).toFixed(0)}% of yesterday's payments so far.` : undefined}
          filename="rpm_af_today_vs_yesterday.xlsx" />
        {tiers.length > 0 && (
          <ClassTable title="Amount mix" subtitle="Payments by the fee price paid (from Economics; not channel-filtered)"
            columns={[
              { key: "price", label: "Price", fmt: "amt", total: "none" },
              { key: "count", label: "Payments", fmt: "int", share: true },
              { key: "value", label: "Amount", fmt: "amt", share: true },
            ]}
            rows={tiers.map((t) => ({ ...t, value: (t.price || 0) * (t.count || 0) }))}
            rowKey={(r) => String(r.price)} filename="rpm_af_amount_mix.xlsx" />
        )}
      </div>

      <SectionHeader icon={TrendingUp} title="Daily Collections" />
      <ChartCard title="Daily fee amount and payments" subtitle={`${dailyRows.length} days · collected fees`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={dailyRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" tickFormatter={moneyAxis} {...AXIS} />
            <YAxis yAxisId="r" orientation="right" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, n) => [n === "Amount" ? fmtCompact(v) : formatIndian(v), n]}
            />
            <Legend itemSorter={null} />
            <Bar yAxisId="l" dataKey="amount" name="Amount" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
            <Line yAxisId="r" type="monotone" dataKey="payments" name="Payments" stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Building2} title="Lender & Repeat Breakdown" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ClassTable title="By lender" subtitle="Not affected by the lender filter — comparison of collected fees"
          columns={[
            { key: "lender", label: "Lender", fmt: "text" },
            { key: "payments", label: "Payments", fmt: "int" },
            { key: "amount", label: "Amount", fmt: "lakh" },
            { key: "avg_fee", label: "Avg fee", fmt: "rupee", total: (_r, t) => (t.payments ? t.amount / t.payments : null) },
            { key: "pct", label: "Share", fmt: "pct", total: "sum" },
          ]}
          rows={lenderRows} rowKey={(r) => r.lender} loading={byLender.isPending} error={byLender.error}
          empty="No payments in this window." chart={{ x: "lender", series: ["payments"] }} />

        <ChartCard
          title="By repeat count"
          subtitle="Raw repeat_count (0 = first-time payer, 1–4 repeats, 5+)"
        >
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={repeatRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="band" {...AXIS} />
              <YAxis tickFormatter={(v) => formatIndian(v)} {...AXIS} />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(v, _n, p) => [`${formatIndian(v)} payments · ${fmtCompact(p.payload.amount)}`, "Payments"]}
              />
              <Bar dataKey="payments" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => (v ? `${v}%` : "")} style={{ fontSize: 11 }} />
                {repeatRows.map((r, idx) => (
                  <Cell key={r.band} fill={idx === 0 ? RPM.applications : RPM.disbursals} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-3">
            <ClassTable
              columns={[
                { key: "band", label: "Repeat count", fmt: "text" },
                { key: "payments", label: "Payments", fmt: "int" },
                { key: "amount", label: "Amount", fmt: "lakh" },
                { key: "pct", label: "Share", fmt: "pct", total: "sum" },
              ]}
              rows={repeatRows} rowKey={(r) => r.band} loading={repeat.isPending} error={repeat.error} />
          </div>
        </ChartCard>
      </div>

      <SectionHeader icon={CreditCard} title="Channel & Payment Method" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ClassTable title="By payment platform & method" subtitle="payment_platform · payment_method"
          columns={[
            { key: "platform", label: "Platform", fmt: "text" },
            { key: "method", label: "Method", fmt: "text" },
            { key: "payments", label: "Payments", fmt: "int" },
            { key: "amount", label: "Amount", fmt: "lakh" },
            { key: "pct", label: "Share", fmt: "pct", total: "sum" },
          ]}
          rows={platformRows} rowKey={(r) => `${r.platform}|${r.method}`} loading={plat.isPending} error={plat.error}
          empty="No payments in this window." />

        <ClassTable title="By sourcing" subtitle="Top 25 sourcing values from the AF report"
          columns={[
            { key: "sourcing", label: "Sourcing", fmt: "text" },
            { key: "payments", label: "Payments", fmt: "int" },
            { key: "amount", label: "Amount", fmt: "lakh" },
            { key: "pct", label: "Share", fmt: "pct", total: "sum" },
          ]}
          rows={sourcingRows} rowKey={(r) => r.sourcing} loading={plat.isPending} error={plat.error}
          empty="No payments in this window." />
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          All numbers reflect <strong>fees actually collected</strong> from{" "}
          <code className="mx-1">rapidmoney_assessment_fee_report</code> filtered on{" "}
          <code className="mx-1">date</code>. Every row in that report has{" "}
          <code className="mx-1">transaction_status = &apos;completed&apos;</code>, so failed attempts are absent
          and no payment success rate is computed. Repeat bands use raw <code className="mx-1">repeat_count</code>{" "}
          where <code className="mx-1">0</code> indicates a customer&apos;s first-time fee payment.
        </p>
      </ChartCard>
    </div>
  );
}
