import {
  Activity, AlertTriangle, ArrowRight, Banknote, CheckCircle2, Cpu,
  Layers, Percent, Repeat, ShieldAlert, TrendingUp, Users, Wallet, XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, fmtCompact, formatCurrency } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmBiExecutive } from "@/features/rpm/api";
import { useEnterpriseFilter } from "@/features/rpm/filters";
import RpmBiFilterBar from "@/features/rpm/components/RpmBiFilterBar";
import BiKpiCard from "@/features/rpm/components/BiKpiCard";

const SEV_CLS = {
  critical: "bg-red-50 border-red-200 text-red-900",
  warn: "bg-amber-50 border-amber-200 text-amber-900",
  info: "bg-primary-50 border-primary-200 text-primary-900",
};

export default function RpmExecutivePage() {
  const fState = useEnterpriseFilter("Last 30 days");
  const exec = useRpmBiExecutive(fState.filter);

  if (exec.isPending && !exec.data) return <LoadingSpinner />;
  if (exec.isError && !exec.data) return <ErrorState error={exec.error} onRetry={exec.refetch} />;

  const d = exec.data || {};
  const c = d.current || {};
  const dl = d.delta || {};
  const b = d.book || {};
  const spark = d.sparkline || [];
  const insights = d.insights || [];
  const prevRange = d.previous_range;
  const unavail = d.unavailable || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Executive Command Center</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            360° RapidMoney Business Intelligence — Funnel, Verification, Loans, Financials, Book &amp; Automated Insights
          </p>
        </div>
        <LiveBadge lastUpdated={exec.lastUpdated} onRefresh={exec.refetch} />
      </div>

      <RpmBiFilterBar state={fState} scope="executive" />

      {prevRange ? (
        <p className="text-xs text-gray-500">
          Comparing selected slice against <strong>{prevRange.from}</strong> to <strong>{prevRange.to}</strong>.
          Click any card with <strong>Drill down</strong> to open its underlying module.
        </p>
      ) : (
        <p className="text-xs text-gray-500">Pick a bounded date range to activate period-over-period comparisons.</p>
      )}

      {/* Automated Business Intelligence Insights */}
      {insights.length > 0 && (
        <div className="space-y-2">
          <SectionHeader icon={ShieldAlert} title="Automated Insights & Bottlenecks" />
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2 ${SEV_CLS[ins.severity] || SEV_CLS.info}`}
              >
                <div>
                  <p className="text-xs font-bold leading-snug">{ins.title}</p>
                  <p className="text-[11px] opacity-85 mt-1 leading-relaxed">{ins.detail}</p>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-black/5">
                  <span className="opacity-75 truncate">{ins.baseline}</span>
                  {ins.drill_path && (
                    <Link
                      to={ins.drill_params?.step ? `${ins.drill_path}?step=${ins.drill_params.step}` : ins.drill_path}
                      className="inline-flex items-center gap-1 font-bold hover:underline shrink-0"
                    >
                      Investigate <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. Journey & Conversion Headlines */}
      <SectionHeader icon={Activity} title="Journey & Conversion Performance" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BiKpiCard
          label="Workflows Started"
          value={formatIndian(c.started)}
          sub={`${formatIndian(c.distinct_users)} unique users · avg ${c.avg_completion_pct ?? 0}% done`}
          delta={dl.started}
          icon={Activity}
          sparkData={spark}
          sparkKey="started"
          sparkColor={RPM.applications}
          definition="Total workflows initiated in window (rapidmoney_workflows_table.workflow_started_at)"
          to="/rapidmoney/funnel"
        />
        <BiKpiCard
          label="Reached AF Stage"
          value={formatIndian(c.reached_af)}
          sub={`${c.wf_to_af_pct ?? 0}% of started · ${formatIndian(c.af_paid_count)} paid AF txns`}
          delta={dl.wf_to_af_pct}
          icon={Percent}
          sparkData={spark}
          sparkKey="reached_af"
          sparkColor={RPM.brand}
          definition="Cumulative workflows reaching assessment_fee_payment or later"
          to="/rapidmoney/conversion"
        />
        <BiKpiCard
          label="Completed Journeys"
          value={formatIndian(c.completed)}
          sub={`${c.completion_pct ?? 0}% completion · med ${c.med_journey_hrs ?? "—"}h in-app`}
          delta={dl.completed}
          icon={CheckCircle2}
          sparkData={spark}
          sparkKey="completed"
          sparkColor={RPM.disbursals}
          definition="Workflows reaching overall_status = 'completed'"
          to="/rapidmoney/funnel"
        />
        <BiKpiCard
          label="Workflow Rejections"
          value={`${c.rejection_pct ?? 0}%`}
          sub={`${formatIndian(c.rejected)} rejected · ${formatIndian(c.in_progress)} in progress`}
          delta={dl.rejection_pct}
          icon={XCircle}
          sparkData={spark}
          sparkKey="rejected"
          sparkColor={RPM.rejected}
          definition="Workflows terminated with overall_status = 'rejected'"
          to="/rapidmoney/rejections"
        />
      </div>

      {/* 2. Verification & BRE Intelligence */}
      <SectionHeader icon={Cpu} title="Verification & Rule Engine (BRE)" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BiKpiCard
          label="KYC & Face Match"
          value={formatIndian(c.kyc_started)}
          sub={`${formatIndian(c.face_matched)} face matched · ${c.kyc_approval_pct ?? 0}% lender ok`}
          delta={dl.kyc_approval_pct}
          icon={Users}
          definition="KYC orchestration records initiated & face-match verified"
          to="/rapidmoney/kyc"
        />
        <BiKpiCard
          label="BRE Evaluated & Approval"
          value={`${c.bre_approval_pct ?? 0}%`}
          sub={`${formatIndian(c.bre_evaluated)} runs · avg ${c.avg_bre_ms ?? 0} ms execution`}
          delta={dl.bre_approval_pct}
          icon={Cpu}
          definition="rapidmoney_bre_summary_table evaluations (APPROVED / total)"
          to="/rapidmoney/bre"
        />
        <BiKpiCard
          label="Workflow -> Disbursal Yield"
          value={`${c.wf_to_disb_pct ?? 0}%`}
          sub={`Loan App->Appr ${c.loan_to_approved_pct ?? 0}% · Appr->Disb ${c.approved_to_disb_pct ?? 0}%`}
          delta={dl.wf_to_disb_pct}
          icon={TrendingUp}
          definition="Funded loans as % of workflows started in the slice"
          to="/rapidmoney/conversion"
        />
        <BiKpiCard
          label="CIBIL Bureau Score"
          unavailable
          unavailableReason={unavail.credit_bureau_score}
          icon={ShieldAlert}
          definition="Never simulated — DB stores HTTP 401 E0032011 / score=0"
        />
      </div>

      {/* 3. Loan Disbursals & Financials */}
      <SectionHeader icon={Banknote} title="Loans, Disbursals & Fee Realizations" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BiKpiCard
          label="Loans Disbursed"
          value={formatIndian(c.disbursed)}
          sub={`${formatIndian(c.borrowers)} borrowers (${c.repeat_pct ?? 0}% repeat)`}
          delta={dl.disbursed}
          icon={Banknote}
          sparkData={spark}
          sparkKey="disbursed"
          sparkColor={RPM.disbursals}
          definition="Completed disbursals (loan_disbursement_table.status = 'completed')"
          to="/rapidmoney/disbursals"
        />
        <BiKpiCard
          label="Gross Disbursed Principal"
          value={fmtCompact(c.gross_amount)}
          sub={`Avg ticket ${formatCurrency(c.avg_ticket)} · Avg ${c.avg_tenure_days ?? 0}d`}
          delta={dl.gross_amount}
          icon={Banknote}
          sparkData={spark}
          sparkKey="gross"
          sparkColor={RPM.amount}
          definition="Principal volume lent (NOT company revenue)"
          to="/rapidmoney/disbursals"
        />
        <BiKpiCard
          label="Net Payout & Deductions"
          value={fmtCompact(c.net_amount)}
          sub={`PF + GST deducted: ${fmtCompact(c.deductions)}`}
          delta={dl.net_amount}
          icon={Wallet}
          definition="Net credited to borrower accounts after upfront PF + GST"
          to="/rapidmoney/economics"
        />
        <BiKpiCard
          label="Assessment Fee Collected"
          value={fmtCompact(c.af_paid_amount)}
          sub={`${formatIndian(c.af_paid_count)} paid of ${formatIndian(c.af_attempts)} attempts`}
          delta={dl.af_paid_amount}
          icon={Repeat}
          definition="Realized completed AF payments from rapidmoney_transactions_table"
          to="/rapidmoney/fees"
        />
      </div>

      {/* 4. Collections & Live Book Position */}
      <SectionHeader icon={Wallet} title="Collections Flow & Current Portfolio Position" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BiKpiCard
          label="Repayments Collected"
          value={fmtCompact(c.collected)}
          sub={`${formatIndian(c.repayment_txns)} settled EMI payments in window`}
          delta={dl.collected}
          icon={Wallet}
          definition="Deduplicated completed repayments converted UTC->IST"
          to="/rapidmoney/repayments"
        />
        <BiKpiCard
          label="Open Book Outstanding"
          value={fmtCompact(b.open_outstanding)}
          sub={`${formatIndian(b.active_count)} active · ${formatIndian(b.overdue_count)} overdue`}
          icon={Layers}
          definition="Live unpaid exposure (as of now, never filtered by flow dates)"
          to="/rapidmoney/collections-mis"
        />
        <BiKpiCard
          label="Overdue Share"
          value={`${b.overdue_pct ?? 0}%`}
          sub={`${fmtCompact(b.overdue_outstanding)} overdue across ${formatIndian(b.overdue_count)} loans`}
          icon={AlertTriangle}
          to="/rapidmoney/collections"
        />
        <BiKpiCard
          label="90+ DPD NPA Stock"
          value={fmtCompact(b.npa_90_outstanding)}
          sub={`${formatIndian(b.npa_90_count)} open 90+ DPD loans`}
          icon={ShieldAlert}
          to="/rapidmoney/npa"
        />
      </div>

      {/* 5. Daily Velocity Chart */}
      <SectionHeader icon={TrendingUp} title="Daily Velocity Trend" />
      <ChartCard
        title="Workflows started, AF stage reached, disbursals & gross principal"
        subtitle={`${spark.length} days shown · active filters applied`}
      >
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={spark} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} tickFormatter={formatIndian} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} tickFormatter={fmtCompact} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, n) => [n === "Gross Disbursed" ? fmtCompact(v) : formatIndian(v), n]}
            />
            <Legend />
            <Bar yAxisId="l" dataKey="started" name="Workflows Started" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="reached_af" name="Reached AF Stage" fill={RPM.brand} />
            <Bar yAxisId="l" dataKey="disbursed" name="Loans Disbursed" fill={RPM.disbursals} />
            <Line yAxisId="r" type="monotone" dataKey="gross" name="Gross Disbursed" stroke={RPM.amount} strokeWidth={2.2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Methodology & Limitations Footnote */}
      <ChartCard title="Data Accuracy & Known Upstream Limitations" subtitle="">
        <div className="text-xs text-gray-500 space-y-1.5 leading-relaxed">
          <p>
            <strong>Counts &amp; Attribution:</strong> Workflows link to loans strictly via <code>application_id</code> (never customer-level attribution or blank <code>workflows.loan_id</code>). Gross principal is never conflated with company revenue.
          </p>
          <p>
            <strong>Unavailable Upstream Metrics:</strong> (1) <em>Credit Bureau Score</em>: {unavail.credit_bureau_score}{" "}
            (2) <em>Approval-to-Disbursal Turnaround</em>: {unavail.end_to_end_tat}
          </p>
        </div>
      </ChartCard>
    </div>
  );
}
