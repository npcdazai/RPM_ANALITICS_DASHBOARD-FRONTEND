import { formatIndian } from "@/lib/format";
import ClassTable from "@/features/rpm/components/ClassTable";
import { fmtCell } from "@/features/rpm/lib/classTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmCustomerRepeatBands, useRpmFreshRepeat, useRpmSharedMobiles } from "@/features/rpm/api";

export default function RpmFreshRepeatPage() {
  const rpmF = useRpmFilter();
  const q = useRpmFreshRepeat(rpmF.filter);
  const s = useRpmSharedMobiles();
  const b = useRpmCustomerRepeatBands(rpmF.filter);
  const col = (key, label) => ({ key, label, fmt: "int", render: (r) => fmtCell(r[key], r.fmt) });
  return (
    <ReportPage title="Fresh and repeat customers" q={q} rpmF={rpmF} endpoints={["/rpm/reports/fresh-repeat"]}
      intro="Repeat means the customer already had a loan paid out on an earlier day.">
      <ClassTable title="Fresh and repeat" totalRow={false} loading={q.isPending} error={q.error}
        note={q.data ? `Another ${formatIndian(q.data.returning_not_borrowed)} people who registered earlier and never borrowed also started again. They are not sign-ups of these dates.` : ""}
        columns={[{ key: "kpi", label: "Measure", fmt: "text" }, col("fresh", "Fresh"), col("repeat", "Repeat"), col("total", "Total"),
          { key: "repeat_pct", label: "Repeat %", fmt: "pct" }]}
        rows={q.data?.rows} rowKey={(r) => r.kpi} />
      <ClassTable title="Customers by number of loans taken" loading={b.isPending} error={b.error}
        subtitle="All customers who ever got a loan, not filtered by the dates above"
        columns={[{ key: "band", label: "Loans taken", fmt: "text" }, { key: "customers", label: "Customers", fmt: "int", share: true, shareLabel: "%" },
          { key: "outstanding", label: "Outstanding now", fmt: "amt" }]}
        rows={b.data} rowKey={(r) => r.band} />
      <ClassTable title="Mobile numbers on more than one account" totalRow={false} loading={s.isPending} error={s.error} maxHeight={420}
        subtitle={s.data ? `${formatIndian(s.data.numbers)} numbers to review · ${formatIndian(s.data.both_borrowed)} where more than one account has borrowed` : ""}
        note="Accounts opened in the last 180 days, not filtered by the dates above. Mobile numbers are not shown."
        columns={[{ key: "customers", label: "Customer IDs", fmt: "text" }, { key: "accounts", label: "Accounts", fmt: "int" },
          { key: "borrowers", label: "Accounts with a loan", fmt: "int" }, { key: "latest", label: "Latest account opened", fmt: "date" }]}
        rows={s.data?.rows} rowKey={(r) => r.customers} empty="No shared numbers." />
    </ReportPage>
  );
}
