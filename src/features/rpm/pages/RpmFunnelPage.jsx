import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Activity, Clock, CheckCircle, Ban, IndianRupee, UserPlus, TrendingDown, Timer, Layers, ChevronLeft, ChevronRight, Eye, Repeat } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import FlowStrip from "@/features/rpm/components/FlowStrip";
import FunnelByDay from "@/features/rpm/components/FunnelByDay";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmJourneyFunnel, useRpmBiStageInspector,
  useRpmRepeatFunnel, useRpmRepeatGap,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import JourneyTimelineModal from "@/features/rpm/components/JourneyTimelineModal";
import { FunnelByLender, FunnelFreshRepeat, FunnelViewSwitch } from "@/features/rpm/components/FunnelSplits";

const fmtHours = (h) => (h == null ? "—" : `${Number(h).toFixed(1)} h`);

export default function RpmFunnelPage() {
  const { user } = useAuth();
  const canInspect = hasPermission(user, "dash.leads"); // one customer's journey
  const [searchParams, setSearchParams] = useSearchParams();
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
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
    // `partner` matches the tag's first segment; `sources` would match the
    // whole Partner_SubId_LeadId tag, which is unique per lead.
    partner: filter.channel || undefined,
  });

  const rp = repeat.data || {};

  /* Overall | Fresh vs Repeat | By lender, kept in the URL (?view=). */
  const view = ["fresh-repeat", "lender"].includes(searchParams.get("view")) ? searchParams.get("view") : "overall";
  const setView = (v) => {
    const next = new URLSearchParams(searchParams);
    if (v === "overall") next.delete("view");
    else next.set("view", v);
    setSearchParams(next, { replace: true });
  };

  if (view === "overall" && funnel.isPending) return <LoadingSpinner />;
  if (view === "overall" && funnel.isError && !funnel.data)
    return <ErrorState error={funnel.error} onRetry={funnel.refetch} />;

  const d = funnel.data || {};
  const s = d.summary || {};
  const steps = d.steps || [];
  const tat = d.turnaround || {};
  const overallTat = tat.overall || {};
  const lenderTat = tat.by_lender || [];
  const sd = stageQ.data || {};
  const ss = sd.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Funnel</h1>
        <p className="text-sm text-gray-500 mt-1">
          How many signed up, paid, got a loan or were rejected, and at which step
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={funnel.lastUpdated} onRefresh={funnel.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/bi/funnel/stage-inspector", "/rpm/journey/funnel", "/rpm/funnel/repeat", "/rpm/funnel/repeat-gap"]} />
      </div>

      <FlowStrip filter={filter} />

      <FunnelViewSwitch value={view} onChange={setView} />

      {view === "fresh-repeat" && <FunnelFreshRepeat filter={filter} />}
      {view === "lender" && <FunnelByLender filter={filter} selectedLenders={rpmF.lenders} />}

      {view === "overall" && (<>

      <SectionHeader icon={TrendingDown} title="What these sign-ups have done till now" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard label="Sign-ups" value={formatIndian(s.started)} theme="purple" icon={UserPlus} />
        <KPICard label="AF paid" value={formatIndian(s.af_paid)} theme="amber" icon={IndianRupee}
          subtitle={`${s.af_paid_pct ?? 0}% of sign-ups`} />
        <KPICard label="Disbursed" value={formatIndian(s.completed)} theme="green" icon={CheckCircle}
          subtitle={`${s.completed_pct ?? 0}% of sign-ups`} />
        <KPICard label="Rejected" value={formatIndian(s.rejected)} theme="red" icon={Ban}
          subtitle={`${s.rejected_pct ?? 0}% of sign-ups`} />
        <KPICard label="Still in progress" value={formatIndian(s.in_progress)} theme="blue" icon={Clock}
          subtitle={s.expired ? `${formatIndian(s.expired)} with no activity for 30+ days` : `${s.in_progress_pct ?? 0}% of sign-ups`} />
      </div>
      <p className="text-xs text-gray-500">
        Disbursed + Rejected + Still in progress = Sign-ups. Some people go on without paying a fee, so more people can be past the fee step than have paid.
      </p>

      <ChartCard
        title="How far these sign-ups got"
        subtitle="Each bar is everyone who reached the step: moved on, rejected there, or still waiting there"
      >
        <ResponsiveContainer width="100%" height={560}>
          <BarChart data={steps.filter((x) => !x.legacy)} layout="vertical" margin={{ top: 8, right: 32, bottom: 8, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={RPM.grid} />
            <XAxis type="number" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <YAxis type="category" dataKey="label" width={170} tick={{ fontSize: 11 }} interval={0} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [formatIndian(v), name]} />
            <Legend itemSorter={null} />
            <Bar dataKey="moved_on" name="Moved on" stackId="s" fill="#16a34a" />
            <Bar dataKey="rejected_here" name="Rejected here" stackId="s" fill="#dc2626" />
            <Bar dataKey="in_progress_here" name="Waiting here" stackId="s" fill="#f59e0b" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ClassTable title="Step by step"
        subtitle="Reached = Moved on + Rejected here + Waiting here. Click a step to see who is there."
        totalRow={false}
        columns={[
          { key: "label", label: "Step", fmt: "text", render: (r) => (
            <>
              <span className={`font-medium ${selectedStep === r.step ? "text-primary-700 underline" : "text-gray-800"}`}>{r.label}</span>
              {r.legacy && (
                <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">legacy</span>
              )}
            </>
          ) },
          { key: "reached", label: "Reached", fmt: "int" },
          { key: "pct_of_first", label: "% of sign-ups", fmt: "pct" },
          { key: "moved_on", label: "Moved on", fmt: "int", render: (r) => (r.outcome ? "—" : formatIndian(r.moved_on)) },
          { key: "rejected_here", label: "Rejected here", fmt: "int",
            render: (r) => (r.rejected_here ? <span className="text-red-700 font-medium">{formatIndian(r.rejected_here)}</span> : "—") },
          { key: "in_progress_here", label: "Waiting here", fmt: "int",
            render: (r) => (r.in_progress_here ? formatIndian(r.in_progress_here) : "—") },
        ]}
        rows={steps.filter((x) => !x.legacy || x.in_progress_here || x.rejected_here)} rowKey={(r) => r.step} loading={funnel.isPending} error={funnel.error}
        onRowClick={(r) => !r.legacy && !r.outcome && selectStep(r.step)} />

      <FunnelByDay filter={filter} />

      <SectionHeader icon={Timer} title="Time taken by people who got a loan" />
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
              <Legend itemSorter={null} />
              <Bar dataKey="median_hours" name="Median (h)" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
              <Bar dataKey="p90_hours" name="P90 (h)" fill={RPM.amount} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ClassTable title="Duration summary (completed journeys)"
          subtitle="Median, P90 and mean of total_time_spent_seconds in hours · first row = Overall"
          totalRow={false}
          columns={[
            { key: "lender", label: "Lender", fmt: "text" },
            { key: "completed", label: "Completed", fmt: "int" },
            { key: "median_hours", label: "Median (h)", fmt: "dec", render: (r) => fmtHours(r.median_hours) },
            { key: "p90_hours", label: "P90 (h)", fmt: "dec", render: (r) => fmtHours(r.p90_hours) },
            { key: "avg_hours", label: "Average (h)", fmt: "dec", render: (r) => fmtHours(r.avg_hours) },
          ]}
          rows={[{ ...overallTat, lender: "Overall" }, ...lenderTat]} rowKey={(r) => r.lender}
          loading={funnel.isPending} error={funnel.error} />
      </div>

      <SectionHeader icon={Layers} title="Look inside one step" />
      <div className="bg-white rounded-2xl border border-primary-100 p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {steps.filter((x) => !x.legacy && !x.outcome).map((st) => (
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
                Recent PII-Safe Workflows Stopped at {sd.label || selectedStep}{canInspect ? " (click row for 360° Timeline)" : ""}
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
                      {canInspect && <th className="py-2 px-3 text-right">Inspect</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(sd.records || []).map((r) => {
                      const targetId = r.application_id || r.workflow_id;
                      return (
                        <tr
                          key={r.workflow_id}
                          onClick={canInspect ? () => setInspectId(targetId) : undefined}
                          className={canInspect ? "cursor-pointer hover:bg-primary-50/50" : ""}
                        >
                          <td className="py-1.5 px-3 font-mono">{targetId}</td>
                          <td className="py-1.5 px-3 font-mono text-gray-500">{r.customer_id || "—"}</td>
                          <td className="py-1.5 px-3 truncate max-w-[140px]">{r.lender_name || "—"}</td>
                          <td className="py-1.5 px-3 font-semibold">{r.overall_status}</td>
                          <td className="py-1.5 px-3 font-mono text-gray-500">{r.last_activity_at?.slice(0, 16) || "—"}</td>
                          <td className="py-1.5 px-3 truncate max-w-[160px] text-red-700">{r.rejection_reason || "—"}</td>
                          {canInspect && (<td className="py-1.5 px-3 text-right">
                            <span className="inline-flex items-center gap-1 text-primary-700 font-semibold">
                              <Eye className="w-3.5 h-3.5" /> 360°
                            </span>
                          </td>)}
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
      <SectionHeader icon={Repeat} title="Customers who came back" />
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

      </>)}

      <JourneyTimelineModal
        identifier={inspectId}
        sectionLabel={`Funnel · ${sd.label || selectedStep}`}
        onClose={() => setInspectId(null)}
      />
    </div>
  );
}
