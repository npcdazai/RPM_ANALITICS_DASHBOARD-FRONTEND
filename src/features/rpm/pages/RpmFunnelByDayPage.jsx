import { useState } from "react";
import { Activity, Ban, CheckCircle, Clock, IndianRupee } from "lucide-react";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import LiveBadge from "@/components/LiveBadge";
import ClassTable from "@/features/rpm/components/ClassTable";
import { NotAvailable } from "@/features/rpm/components/FunnelSplits";
import {
  FUNNEL_DAILY_PATH, useRpmAfDaily, useRpmDailyTrend, useRpmFilterSupportMap, useRpmFunnelDaily,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { endpointListed, joinDaily } from "@/features/rpm/lib/funnelSplit";

/*
 * Funnel → By day (gap batch 5, round 2). Rows = application (journey start)
 * dates. The cohort view (each step, rejections Internal | Lender, AF paid,
 * conversion %) comes from the round-2 backend endpoint once the server lists
 * it; until then the page shows the event-dated day table it can build from
 * the existing daily endpoints, labelled as such.
 */
export default function RpmFunnelByDayPage() {
  const rpmF = useRpmFilter("Last 30 days");
  const { filter } = rpmF;
  const [dview, setDview] = useState("reached");
  const supportQ = useRpmFilterSupportMap();
  const listed = endpointListed(supportQ.data, FUNNEL_DAILY_PATH);
  const cohortQ = useRpmFunnelDaily(filter, dview, listed === true);
  const trend = useRpmDailyTrend(filter);
  const af = useRpmAfDaily(filter);

  const eventRows = joinDaily(trend.data || [], af.data || []);
  const tot = eventRows.reduce((a, r) => ({
    applications: a.applications + r.applications, af_paid: a.af_paid + r.af_paid,
    disbursals: a.disbursals + r.disbursals, disbursed_amount: a.disbursed_amount + r.disbursed_amount,
  }), { applications: 0, af_paid: 0, disbursals: 0, disbursed_amount: 0 });

  const cohort = cohortQ.data;
  const cohortRows = cohort?.rows || cohort?.days || [];
  const steps = cohort?.steps || [];
  const k = cohort?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Funnel by day</h1>
        <p className="text-sm text-gray-500 mt-1">One row per day, so a bad day stands out</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={(listed ? cohortQ : trend).lastUpdated} onRefresh={(listed ? cohortQ : trend).refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={listed ? [FUNNEL_DAILY_PATH] : ["/rpm/trends/daily", "/rpm/af/daily"]} />
      </div>

      {listed === true ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
            <KPICard label="Applications" value={formatIndian(k.applications)} theme="blue" icon={Activity} />
            <KPICard label="In progress now" value={formatIndian(k.in_progress)} theme="amber" icon={Clock} />
            <KPICard label="Rejected" value={formatIndian(k.rejected)} theme="red" icon={Ban} />
            <KPICard label="Disbursed" value={formatIndian(k.disbursed)} theme="green" icon={CheckCircle} />
            <KPICard label="Most waiting at" value={k.most_waiting_at?.label || k.most_waiting_at || "—"} theme="navy"
              icon={Clock} subtitle={k.most_waiting_at?.n != null ? `${formatIndian(k.most_waiting_at.n)} journeys` : undefined} />
          </div>

          <div role="tablist" aria-label="Step count" className="inline-flex rounded-xl bg-gray-100 p-1">
            {[["reached", "Reached the step"], ["current", "Waiting at the step now"]].map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={dview === v} onClick={() => setDview(v)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  dview === v ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
                {l}
              </button>
            ))}
          </div>

          <ClassTable title="Journeys by start day"
            subtitle={dview === "reached" ? "Each step = journeys that reached it or went further" : "Each step = journeys waiting there now"}
            columns={[
              { key: "date", label: "Day", fmt: "date" },
              { key: "applications", label: "Applications", fmt: "int" },
              ...steps.map((st) => ({ key: st.step || st.key, label: st.label, fmt: "int", group: "Steps" })),
              { key: "rejected_internal", label: "Internal", fmt: "int", group: "Rejected" },
              { key: "rejected_lender", label: "Lender", fmt: "int", group: "Rejected" },
              { key: "af_paid", label: "AF paid", fmt: "int", pctOf: "applications", pctLabel: "App→AF %" },
              { key: "disbursed", label: "Disbursed", fmt: "int", pctOf: "applications", pctLabel: "App→Disb %" },
            ]}
            rows={cohortRows} rowKey={(r) => r.date} loading={cohortQ.isPending} error={cohortQ.error}
            filename="rpm_funnel_by_day.xlsx" />
        </>
      ) : (
        <>
          <NotAvailable>
            Not available yet: the journey-by-start-day table (each step, rejections, conversion %) needs
            {" "}{FUNNEL_DAILY_PATH}, which the server does not serve today. Below is what the existing daily
            endpoints give: each count on its own event date.
          </NotAvailable>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard label="Applications" value={formatIndian(tot.applications)} theme="blue" icon={Activity}
              subtitle="by application date" />
            <KPICard label="AF paid" value={formatIndian(tot.af_paid)} theme="sunset" icon={IndianRupee}
              subtitle="by fee payment date" />
            <KPICard label="Disbursals" value={formatIndian(tot.disbursals)} theme="green" icon={CheckCircle}
              subtitle="by disbursal date" />
            <KPICard label="Disbursed" value={`₹${formatIndian(Math.round(tot.disbursed_amount))}`} theme="navy"
              icon={IndianRupee} subtitle="by disbursal date" />
          </div>

          <ClassTable title="By day (event dates)"
            subtitle="Not a cohort: a fee paid today may belong to an application from last week"
            columns={[
              { key: "day", label: "Day", fmt: "date" },
              { key: "applications", label: "Applications", fmt: "int" },
              { key: "af_paid", label: "AF paid", fmt: "int" },
              { key: "af_amount", label: "AF ₹", fmt: "amt" },
              { key: "disbursals", label: "Disbursals", fmt: "int" },
              { key: "disbursed_amount", label: "Disbursed ₹", fmt: "amt" },
            ]}
            rows={eventRows} rowKey={(r) => r.day}
            loading={trend.isPending || af.isPending} error={trend.error || af.error}
            chart={{ x: "day", series: ["applications", "af_paid", "disbursals"], type: "line" }}
            filename="rpm_funnel_by_day_events.xlsx" />
        </>
      )}
    </div>
  );
}
