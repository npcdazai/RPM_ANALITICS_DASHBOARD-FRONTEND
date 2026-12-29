import { formatIndian } from "@/lib/format";
import ClassTable from "@/features/rpm/components/ClassTable";
import { fmtCell } from "@/features/rpm/lib/classTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmFreshRepeat, useRpmSharedMobiles } from "@/features/rpm/api";

export default function RpmFreshRepeatPage() {
  const rpmF = useRpmFilter();
  const q = useRpmFreshRepeat(rpmF.filter);
  const s = useRpmSharedMobiles();
  const col = (key, label) => ({ key, label, fmt: "int", render: (r) => fmtCell(r[key], r.fmt) });
  return (
    <ReportPage title="Fresh and repeat customers" q={q} rpmF={rpmF} endpoints={["/rpm/reports/fresh-repeat"]}
      intro="Repeat means the customer already had a loan disbursed before that event.">
      <ClassTable title="Fresh and repeat" totalRow={false} loading={q.isPending} error={q.error}
        note={q.data ? `Repeat sign-ups are past borrowers who started another journey. Another ${formatIndian(q.data.returning_not_borrowed)} returning customers who have never borrowed are not counted as sign-ups.` : ""}
        columns={[{ key: "kpi", label: "Measure", fmt: "text" }, col("fresh", "Fresh"), col("repeat", "Repeat"), col("total", "Total"),
          { key: "repeat_pct", label: "Repeat %", fmt: "pct" }]}
        rows={q.data?.rows} rowKey={(r) => r.kpi} />
      <ClassTable title="Mobile numbers on more than one account" totalRow={false} loading={s.isPending} error={s.error} maxHeight={420}
        subtitle={s.data ? `${formatIndian(s.data.numbers)} numbers to review · ${formatIndian(s.data.both_borrowed)} where more than one account has borrowed` : ""}
        note="Accounts opened in the last 180 days, not filtered by the dates above. Mobile numbers are not shown."
        columns={[{ key: "customers", label: "Customer IDs", fmt: "text" }, { key: "accounts", label: "Accounts", fmt: "int" },
          { key: "borrowers", label: "Accounts with a loan", fmt: "int" }, { key: "latest", label: "Latest account opened", fmt: "date" }]}
        rows={s.data?.rows} rowKey={(r) => r.customers} empty="No shared numbers." />
    </ReportPage>
  );
}
