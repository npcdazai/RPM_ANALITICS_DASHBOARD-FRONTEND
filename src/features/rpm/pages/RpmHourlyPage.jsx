import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmHourly } from "@/features/rpm/api";

const int = (key, label, group) => ({ key, label, group, fmt: "int" });

export default function RpmHourlyPage() {
  const rpmF = useRpmFilter();
  const q = useRpmHourly(rpmF.filter);
  const d = q.data;
  const st = { loading: q.isPending, error: q.error };
  return (
    <ReportPage title="Hour and weekday pattern" q={q} rpmF={rpmF} endpoints={["/rpm/reports/hourly"]}
      intro="When customers sign up, pay, apply and get their money (IST).">
      <ClassTable title="Weekday against weekend" totalRow={false} {...st}
        subtitle={d ? `${d.weekdays} weekdays and ${d.weekend_days} weekend days in this range` : ""}
        columns={[{ key: "metric", label: "Measure", fmt: "text" }, int("total", "Total"), int("weekday_avg", "Weekday average"),
          int("weekend_avg", "Weekend average"), { key: "weekend_vs_weekday_pct", label: "Weekend vs weekday", fmt: "pct" },
          { key: "peak_hour", label: "Busiest hour", fmt: "text" }, { key: "peak_share_pct", label: "Share in that hour", fmt: "pct" }]}
        rows={d?.week} rowKey={(r) => r.metric} />
      <ClassTable title="By hour" {...st} note={`Disbursals: loans disbursed on these dates, at the hour the payout was sent to the lender.${d?.disbursals_no_time ? ` ${d.disbursals_no_time} without a time are only in the total above.` : ""}`}
        chart={{ x: "label", series: ["signups", "fees", "applications", "disbursals"], type: "line" }} defaultView="chart"
        columns={[{ key: "label", label: "Hour", fmt: "text" }, int("signups", "Sign-ups"), int("fees", "Fees paid"),
          int("applications", "Applications"), int("disbursals", "Disbursals")]}
        rows={d?.hours} rowKey={(r) => r.label} />
      <ClassTable title="By source" totalRow={false} {...st}
        columns={[{ key: "source", label: "Source", fmt: "text" }, int("signups", "Sign-ups"), { key: "signup_peak", label: "Busiest sign-up hour", fmt: "text" },
          int("night", "00–06", "Sign-ups by time of day"), int("morning", "06–12", "Sign-ups by time of day"),
          int("afternoon", "12–18", "Sign-ups by time of day"), int("evening", "18–24", "Sign-ups by time of day"),
          int("fees", "Fees paid"), { key: "fee_peak", label: "Busiest fee hour", fmt: "text" }]}
        rows={d?.by_source} rowKey={(r) => r.source} />
    </ReportPage>
  );
}
