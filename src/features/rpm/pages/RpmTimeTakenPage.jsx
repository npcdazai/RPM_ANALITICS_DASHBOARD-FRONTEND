import { formatIndian } from "@/lib/format";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage, days, hrs } from "@/features/rpm/components/ReportPage";
import { useRpmFeeToDisbursal, useRpmSignupToFee } from "@/features/rpm/api";

const stat = (render, extra = {}) => [["p50", "Half within"], ["avg", "Average"], ["p25", "25% within"], ["p75", "75% within"],
  ["p90", "90% within"], ["min", "Fastest"], ["max", "Slowest"]]
  .map(([key, label]) => ({ key, label, fmt: "dec", total: "none", group: "Time taken", render: (r) => render(r[key]), ...extra }));
const pctCol = (key, label, group) => ({ key, label, group, fmt: "pct", total: "none" });

export default function RpmTimeTakenPage() {
  const rpmF = useRpmFilter();
  const su = useRpmSignupToFee(rpmF.filter);
  const fd = useRpmFeeToDisbursal(rpmF.filter);
  const d = su.data;
  const o = d?.overall;
  const bucketCols = (d?.buckets || []).map((b) => ({ key: b.key, label: b.label, fmt: "int", group: "Paid after" }));
  const matured = [pctCol("in_24h_pct", "In 24 hours", "Paid, of those old enough"),
    pctCol("in_7d_pct", "In 7 days", "Paid, of those old enough"), pctCol("in_30d_pct", "In 30 days", "Paid, of those old enough")];
  const state = { loading: su.isPending, error: su.error };
  return (
    <ReportPage title="Time taken" q={su} rpmF={rpmF} endpoints={["/rpm/reports/signup-to-fee", "/rpm/reports/fee-to-disbursal"]}
      intro="How long customers take from sign-up to the assessment fee, and from the fee to money in the bank.">
      <ClassTable title="Sign-up to fee, by source" totalRow={false} {...state}
        subtitle={o ? `${formatIndian(o.signups)} sign-ups · ${formatIndian(o.paid)} paid (${o.paid_pct ?? 0}%) · half of the payers paid within ${hrs(o.p50)}` : "By sign-up date"}
        note="By sign-up date. A share only counts customers whose 24 hours, 7 days or 30 days are already over; a dash means nobody is that old yet."
        columns={[{ key: "source", label: "First source", fmt: "text" }, { key: "signups", label: "Sign-ups", fmt: "int" },
          { key: "paid", label: "Paid the fee", fmt: "int" }, { key: "paid_pct", label: "Paid %", fmt: "pct" },
          { key: "not_yet", label: "Not yet", fmt: "int" }, ...matured, ...stat(hrs)]}
        rows={d && (o ? [...d.by_source, { ...o, source: "All sources" }] : [])} rowKey={(r) => r.source} />
      <ClassTable title="Sign-up to fee, in time bands" totalRow={false} {...state}
        columns={[{ key: "source", label: "First source", fmt: "text" }, ...bucketCols, { key: "paid", label: "Paid", fmt: "int" }]}
        rows={d && (o ? [...d.by_source.filter((r) => r.paid > 0), { ...o, source: "All sources" }] : [])} rowKey={(r) => r.source} />
      <ClassTable title="By sign-up day" totalRow={false} {...state} maxHeight={420}
        subtitle="A recent day always looks lower: its customers have had less time. Compare the 24-hour column."
        columns={[{ key: "day", label: "Signed up on", fmt: "date" }, { key: "signups", label: "Sign-ups", fmt: "int" },
          { key: "paid", label: "Paid so far", fmt: "int" }, { key: "paid_pct", label: "Paid %", fmt: "pct" }, ...matured,
          pctCol("matured_30d_pct", "30 days over", "Paid, of those old enough"), ...stat(hrs).slice(0, 2)]}
        rows={d && [...d.by_day].reverse()} rowKey={(r) => r.day} />
      <ClassTable title="Fee to disbursal" totalRow={false} loading={fd.isPending} error={fd.error}
        subtitle="By disbursal date, for fresh and repeat customers, each lender and each source"
        note="Whole days: the database keeps a disbursal date, not a time. Loans whose borrower paid no fee in the 90 days before are counted under Disbursed but have no time."
        columns={[{ key: "kind", label: "Split", fmt: "text", render: (r) => ({ all: "Total", type: "Customer", lender: "Lender", source: "Source" })[r.kind] },
          { key: "label", label: "Name", fmt: "text" }, { key: "loans", label: "Disbursed", fmt: "int" }, { key: "timed", label: "With a fee", fmt: "int" },
          ...(fd.data?.buckets || []).map((b) => ({ key: b.key, label: b.label, fmt: "int", group: "Disbursed after" })),
          pctCol("in_7d_pct", "In 7 days"), pctCol("in_30d_pct", "In 30 days"), ...stat(days)]}
        rows={fd.data?.rows} rowKey={(r) => `${r.kind}|${r.label}`} />
    </ReportPage>
  );
}
