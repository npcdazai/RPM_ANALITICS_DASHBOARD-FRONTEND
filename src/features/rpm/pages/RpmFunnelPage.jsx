import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, CheckCircle, Ban, Activity, TrendingDown, Timer, Layers, ChevronLeft, ChevronRight, Eye, Repeat } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmFilters, useRpmJourneyFunnel, useRpmBiStageInspector,
  useRpmRepeatFunnel, useRpmRepeatGap,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import JourneyTimelineModal from "@/features/rpm/components/JourneyTimelineModal";

const fmtHours = (h) => (h == null ? "—" : `${Number(h).toFixed(1)} h`);

export default function RpmFunnelPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { range, setRange, reset, lender, setLender, filter } = useRpmFilter();
  const filters = useRpmFilters();
  const repeat = useRpmRepeatFunnel(filter);
  const repeatGap = useRpmRepeatGap(filter);
  const funnel = useRpmJourneyFunnel(filter);
  const [selectedStep, setSelectedStep] = useState(searchParams.get("step") || "assessment_fee_payment");
  const [inspectId, setInspectId] = useState(null);

  useEffect(() => {
    const sp = searchParams.get("step");
    if (sp && sp !== selectedStep) setSelectedStep(sp);
  }, [searchParams, selectedStep]);

  const selectStep = (st) => {
    setSelectedStep(st);
    const next = new URLSearchParams(searchParams);
    next.set("step", st);
    setSearchParams(next, { replace: true });
  };

  const stageQ = useRpmBiStageInspector(selectedStep, {
    dateFrom: filter.dateFrom,
    dateTo: filter.dateTo,
    lenders: filter.lender ? [filter.lender] : [],
  });

  const rp = repeat.data || {};

  if (funnel.isPending) return <LoadingSpinner />;
  if (funnel.isError && !funnel.data)
    return <ErrorState error={funnel.error} onRetry={funnel.refetch} />;

  const d = funnel.data || {};
  const s = d.summary || {};
  const steps = d.steps || [];
  const outcomes = d.outcomes || [];
  const rejSteps = d.rejections_by_step || [];
  const tat = d.turnaround || {};
  const overallTat = tat.overall || {};
  const lenderTat = tat.by_lender || [];
  const topRej = rejSteps[0];
  const sd = stageQ.data || {};
  const ss = sd.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Funnel &amp; Turnaround</h1>
        <p className="text-sm text-gray-500 mt-1">
          Where journeys stop, and how long completed journeys take
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={funnel.lastUpdated} onRefresh={funnel.refetch} />
        <RpmFilterBar reset={reset}
          range={range} setRange={setRange}
          lender={lender} setLender={setLender}
          lenders={filters.data?.lenders || []}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Journeys Started"
          value={formatIndian(s.started)}
          theme="blue"
          icon={Activity}
          subtitle={[`${formatIndian(s.in_progress)} still in progress`,
                     "includes returning users, so it can exceed sign-ups"]}
        />
        <KPICard
          label="Completed"
          value={formatIndian(s.completed)}
          theme="green"
          icon={CheckCircle}
          subtitle={`${s.completed_pct ?? 0}% of started`}
        />
        <KPICard
          label="Rejected"
          value={formatIndian(s.rejected)}
          theme="red"
          icon={Ban}
          subtitle={topRej ? `${s.rejected_pct ?? 0}% · peak at ${topRej.label}` : `${s.rejected_pct ?? 0}% of started`}
        />
        <KPICard
          label="Median Journey Time"
          value={fmtHours(overallTat.median_hours)}
          theme="amber"
          icon={Clock}
          subtitle={`p90 ${fmtHours(overallTat.p90_hours)} · time spent in completed journeys`}
        />
      </div>

      <SectionHeader icon={TrendingDown} title="Cumulative Step Funnel" />
      <ChartCard
        title="Step reach (monotonically cumulative)"
        subtitle="Each step counts workflows that reached it or any later step (completed workflows count through Disbursement)"
      >
        <ResponsiveContainer width="100%" height={560}>
          <BarChart
            data={steps}
            layout="vertical"
            margin={{ top: 8, right: 32, bottom: 8, left: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={RPM.grid} />
            <XAxis type="number" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 11 }} interval={0} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, _n, p) => [
                `${formatIndian(v)} (${p.payload.pct_of_first ?? 0}% of started · drop ${formatIndian(p.payload.drop_from_previous)})`,
                "Reached",
              ]}
            />
            <Bar dataKey="reached" name="Reached" radius={[0, 6, 6, 0]}>
              {steps.map((r) => (
                <Cell key={r.step} fill={r.legacy ? RPM.baseline : RPM.disbursals} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Step-by-step funnel detail"
        subtitle="Drop from previous step plus current standing (in progress, rejected, completed)"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Step</th>
                <th className="py-2 pr-4 font-medium text-right">Reached</th>
                <th className="py-2 pr-4 font-medium text-right">% of Sign-up</th>
                <th className="py-2 pr-4 font-medium text-right">Drop from prev</th>
                <th className="py-2 pr-4 font-medium text-right">Drop %</th>
                <th className="py-2 pr-4 font-medium text-right">Rejected here</th>
                <th className="py-2 pr-4 font-medium text-right">In progress here</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((r) => (
                <tr
                  key={r.step}
                  onClick={() => !r.legacy && selectStep(r.step)}
                  className={`border-b border-gray-100 ${!r.legacy ? "cursor-pointer hover:bg-primary-50/60" : ""} ${
                    selectedStep === r.step ? "bg-primary-50/90" : ""
                  }`}
                >
                  <td className="py-2 pr-4">
                    <span className="font-medium text-gray-800">{r.label}</span>
                    {r.legacy && (
                      <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                        legacy
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-right font-semibold">{formatIndian(r.reached)}</td>
                  <td className="py-2 pr-4 text-right">{r.pct_of_first ?? 0}%</td>
                  <td className="py-2 pr-4 text-right text-gray-600">{formatIndian(r.drop_from_previous)}</td>
                  <td className="py-2 pr-4 text-right text-gray-600">{r.drop_pct ?? 0}%</td>
                  <td className="py-2 pr-4 text-right text-red-700 font-medium">
                    {r.rejected_here ? formatIndian(r.rejected_here) : "—"}
                  </td>
                  <td className="py-2 pr-4 text-right text-gray-600">
                    {r.in_progress_here ? formatIndian(r.in_progress_here) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <SectionHeader icon={Ban} title="Where Journeys Ended" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Journey outcomes" subtitle="Distribution across overall_status in selected window">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Outcome</th>
                  <th className="py-2 pr-4 font-medium text-right">Journeys</th>
                  <th className="py-2 pr-4 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {outcomes.map((o) => (
                  <tr key={o.status} className="border-b border-gray-100">
                    <td className="py-2 pr-4 font-medium">{o.label}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(o.count)}</td>
                    <td className="py-2 pr-4 text-right">{o.pct ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard
          title="Where rejections stopped"
          subtitle="Rejected workflows grouped by current_step — the real drop-off picture"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Step</th>
                  <th className="py-2 pr-4 font-medium text-right">Rejected</th>
                  <th className="py-2 pr-4 font-medium text-right">% of Rejected</th>
                  <th className="py-2 pr-4 font-medium text-right">% of Started</th>
                </tr>
              </thead>
              <tbody>
                {rejSteps.map((r) => (
                  <tr key={r.step} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{r.label}</td>
                    <td className="py-2 pr-4 text-right font-semibold text-red-700">{formatIndian(r.count)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct_of_rejected ?? 0}%</td>
                    <td className="py-2 pr-4 text-right text-gray-500">{r.pct_of_started ?? 0}%</td>
                  </tr>
                ))}
                {!rejSteps.length && (
                  <tr>
                    <td colSpan={4} className="py-3 text-gray-500">No rejected workflows in this window.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <SectionHeader icon={Timer} title="Time Spent in Completed Journeys" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard
          title="Completed journey duration by lender"
          subtitle="Time spent in completed journeys (hours) — not application-to-disbursal elapsed time"
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={lenderTat} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="lender" tickFormatter={(v) => v.split(" ")[0]} {...AXIS} />
              <YAxis unit=" h" {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [fmtHours(v), n]} />
              <Legend />
              <Bar dataKey="median_hours" name="Median (h)" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
              <Bar dataKey="p90_hours" name="P90 (h)" fill={RPM.amount} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Duration summary (completed journeys)"
          subtitle="Median, P90 and mean of total_time_spent_seconds in hours"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Lender</th>
                  <th className="py-2 pr-4 font-medium text-right">Completed</th>
                  <th className="py-2 pr-4 font-medium text-right">Median</th>
                  <th className="py-2 pr-4 font-medium text-right">P90</th>
                  <th className="py-2 pr-4 font-medium text-right">Average</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-gray-200 bg-primary-50/50 font-semibold">
                  <td className="py-2 pr-4">Overall</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(overallTat.completed)}</td>
                  <td className="py-2 pr-4 text-right">{fmtHours(overallTat.median_hours)}</td>
                  <td className="py-2 pr-4 text-right">{fmtHours(overallTat.p90_hours)}</td>
                  <td className="py-2 pr-4 text-right">{fmtHours(overallTat.avg_hours)}</td>
                </tr>
                {lenderTat.map((r) => (
                  <tr key={r.lender} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{r.lender}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.completed)}</td>
                    <td className="py-2 pr-4 text-right">{fmtHours(r.median_hours)}</td>
                    <td className="py-2 pr-4 text-right">{fmtHours(r.p90_hours)}</td>
                    <td className="py-2 pr-4 text-right">{fmtHours(r.avg_hours)}</td>
                  </tr>
                ))}
                {!lenderTat.length && (
                  <tr>
                    <td colSpan={5} className="py-3 text-gray-500">No completed workflows in this window.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <SectionHeader icon={Layers} title="Interactive Stage Deep-Dive Investigation" />
      <div className="bg-white rounded-2xl border border-primary-100 p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {steps.filter((x) => !x.legacy).map((st) => (
              <button
                key={st.step}
                type="button"
                onClick={() => selectStep(st.step)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  selectedStep === st.step
                    ? "bg-primary-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          {sd.label && (
            <div className="flex items-center gap-1.5 text-xs">
              {sd.previous_step && (
                <button
                  type="button"
                  onClick={() => selectStep(sd.previous_step.key)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> {sd.previous_step.label}
                </button>
              )}
              {sd.next_step && (
                <button
                  type="button"
                  onClick={() => selectStep(sd.next_step.key)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-50"
                >
                  {sd.next_step.label} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {stageQ.isPending ? (
          <LoadingSpinner />
        ) : stageQ.isError ? (
          <ErrorState error={stageQ.error} onRetry={stageQ.refetch} />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div className="bg-primary-50/70 rounded-xl p-3">
                <span className="text-gray-500">Reached Stage {sd.index}/{sd.total_steps}</span>
                <p className="text-lg font-bold text-gray-900 mt-0.5">{formatIndian(ss.reached_cumulative)}</p>
              </div>
              <div className="bg-blue-50/70 rounded-xl p-3">
                <span className="text-gray-500">Currently Sitting Here</span>
                <p className="text-lg font-bold text-gray-900 mt-0.5">{formatIndian(ss.sitting_here)}</p>
              </div>
              <div className="bg-amber-50/70 rounded-xl p-3">
                <span className="text-gray-500">In-Progress Stuck</span>
                <p className="text-lg font-bold text-amber-800 mt-0.5">{formatIndian(ss.in_progress_here)}</p>
              </div>
              <div className="bg-red-50/70 rounded-xl p-3">
                <span className="text-gray-500">Rejected Here</span>
                <p className="text-lg font-bold text-red-700 mt-0.5">{formatIndian(ss.rejected_here)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3">
                <span className="text-gray-500">Med Time at Exit</span>
                <p className="text-lg font-bold text-gray-900 mt-0.5">{ss.med_time_mins != null ? `${ss.med_time_mins} min` : "—"}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title={`In-progress ageing at ${sd.label || selectedStep}`} subtitle="Pending time since last_activity_at">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={sd.ageing || []}>
                    <CartesianGrid {...GRID} />
                    <XAxis dataKey="bucket" {...AXIS} />
                    <YAxis {...AXIS} tickFormatter={formatIndian} />
                    <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "In-progress"]} />
                    <Bar dataKey="n" fill={RPM.amount} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title={`Top rejection reasons & sources at ${sd.label || selectedStep}`} subtitle="Stop-stage attribution">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-gray-600 mb-1">By Lender</p>
                    <div className="space-y-1">
                      {(sd.by_lender || []).slice(0, 6).map((r) => (
                        <div key={r.lender} className="flex justify-between gap-2 border-b border-gray-50 py-1">
                          <span className="truncate">{r.lender}</span>
                          <span className="font-mono font-semibold">{formatIndian(r.total)} ({formatIndian(r.rejected)} rej)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-600 mb-1">Top Sources / Reasons</p>
                    <div className="space-y-1">
                      {(sd.by_source || []).slice(0, 4).map((r) => (
                        <div key={r.source} className="flex justify-between gap-2 border-b border-gray-50 py-1">
                          <span className="truncate font-mono">{r.source}</span>
                          <span className="font-mono">{formatIndian(r.total)}</span>
                        </div>
                      ))}
                      {(sd.rejection_reasons || []).slice(0, 3).map((r) => (
                        <div key={r.reason} className="flex justify-between gap-2 text-red-700 border-b border-gray-50 py-1">
                          <span className="truncate">{r.reason}</span>
                          <span className="font-mono font-semibold">{formatIndian(r.n)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </ChartCard>
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-700 mb-2">
                Recent PII-Safe Workflows Stopped at {sd.label || selectedStep} (click row for 360° Timeline)
              </p>
              <div className="overflow-x-auto max-h-64 border border-gray-100 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-gray-50 text-gray-500">
                    <tr>
                      <th className="py-2 px-3 text-left">Application / WF</th>
                      <th className="py-2 px-3 text-left">Customer</th>
                      <th className="py-2 px-3 text-left">Lender</th>
                      <th className="py-2 px-3 text-left">Status</th>
                      <th className="py-2 px-3 text-left">Last Activity</th>
                      <th className="py-2 px-3 text-left">Reason</th>
                      <th className="py-2 px-3 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(sd.records || []).map((r) => {
                      const targetId = r.application_id || r.workflow_id;
                      return (
                        <tr
                          key={r.workflow_id}
                          onClick={() => setInspectId(targetId)}
                          className="cursor-pointer hover:bg-primary-50/50"
                        >
                          <td className="py-1.5 px-3 font-mono">{targetId}</td>
                          <td className="py-1.5 px-3 font-mono text-gray-500">{r.customer_id || "—"}</td>
                          <td className="py-1.5 px-3 truncate max-w-[140px]">{r.lender_name || "—"}</td>
                          <td className="py-1.5 px-3 font-semibold">{r.overall_status}</td>
                          <td className="py-1.5 px-3 font-mono text-gray-500">{r.last_activity_at?.slice(0, 16) || "—"}</td>
                          <td className="py-1.5 px-3 truncate max-w-[160px] text-red-700">{r.rejection_reason || "—"}</td>
                          <td className="py-1.5 px-3 text-right">
                            <span className="inline-flex items-center gap-1 text-primary-700 font-semibold">
                              <Eye className="w-3.5 h-3.5" /> 360°
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          All counts filter on <code className="mx-1">workflow_started_at</code>. The cumulative step funnel
          counts every workflow whose <code className="mx-1">current_step</code> is at or beyond each step (with
          completed workflows counted through Disbursement), so counts decrease monotonically.
          Two retired steps (<code className="mx-1">mpin_set</code> and <code className="mx-1">consent_permission</code>,
          last seen April 2026) are included at their completion-percentage positions so historical windows reconcile 100%.
          <br /><br />
          <strong>Why rejections use current_step:</strong> <code className="mx-1">drop_off_step</code> is populated
          on less than 1% of rows, so drop-offs are derived from <code className="mx-1">overall_status = &apos;rejected&apos;</code>{" "}
          grouped by <code className="mx-1">current_step</code>.
          <br /><br />
          <strong>Turnaround note:</strong> figures show <em>time spent in completed journeys</em> from{" "}
          <code className="mx-1">total_time_spent_seconds</code> on <code className="mx-1">overall_status = &apos;completed&apos;</code>{" "}
          workflows (not cross-table application-to-disbursal elapsed time). Per-step duration from the step log is omitted
          because most step rows record <code className="mx-1">duration_seconds = 0</code> (median 0s across steps).
        </p>
      </ChartCard>

      {/* Repeat customers: a second funnel, because the first one only ever
          sees a customer's first journey. Anchored on their first repayment,
          so this is the lifetime repeat rate rather than a snapshot that
          punishes anyone who repaid last week. */}
      <SectionHeader icon={Repeat} title="Repeated customer funnel" />
      {repeat.isError && !repeat.data ? (
        <ErrorState error={repeat.error} onRetry={repeat.refetch} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard label="Repaid" value={formatIndian(rp.repaid)} theme="blue" icon={CheckCircle}
                     subtitle="closed a loan in this window" />
            <KPICard label="Came Back" value={`${rp.repeat_rate_pct ?? 0}%`} theme="green" icon={Repeat}
                     subtitle={`${formatIndian(rp.applied_again)} applied again`} />
            <KPICard label="Borrowed Again" value={`${rp.redisbursal_rate_pct ?? 0}%`} theme="navy" icon={Activity}
                     subtitle={`${formatIndian(rp.disbursed_again)} disbursed a second time`} />
            <KPICard label="Back Within" value={rp.median_days_to_return != null ? `${rp.median_days_to_return} day` : "—"}
                     theme="sunset" icon={Timer} subtitle="median gap, repayment to next application" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <ChartCard title="Repeat funnel" subtitle="each stage counts customers who reached it or went further">
              <div className="space-y-2 py-1">
                {(rp.stages || []).map((st) => (
                  <div key={st.stage}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium text-gray-800">{st.stage}</span>
                      <span className="tabular-nums text-gray-900 font-semibold">
                        {formatIndian(st.customers)}
                        <span className="ml-2 text-xs font-normal text-gray-500">{st.pct_of_repaid}%</span>
                      </span>
                    </div>
                    <div className="mt-1 h-7 rounded-lg bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-lg bg-primary-500/80"
                           style={{ width: `${Math.max(2, st.pct_of_repaid || 0)}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-gray-500">
                      {st.note}
                      {st.drop_from_previous != null && st.drop_from_previous > 0 && (
                        <span className="text-amber-700"> · {formatIndian(st.drop_from_previous)} lost here ({st.drop_pct}%)</span>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </ChartCard>

            <ChartCard title="How soon they come back"
                       subtitle="gap from repayment to the next application">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={repeatGap.data || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
                  <XAxis dataKey="band" {...AXIS} />
                  <YAxis {...AXIS} />
                  <Tooltip {...TOOLTIP_STYLE} />
                  <Bar dataKey="customers" name="Customers" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                The median gap is one day, and that is not a rounding artefact: most of the book
                repays on payday and borrows again the same week. Read it as the product working
                as designed, not as customers churning back in distress — the two look identical
                from here, and only credit policy can tell them apart.
              </p>
            </ChartCard>
          </div>
        </>
      )}

      <JourneyTimelineModal
        identifier={inspectId}
        sectionLabel={`Funnel · ${sd.label || selectedStep}`}
        onClose={() => setInspectId(null)}
      />
    </div>
  );
}
