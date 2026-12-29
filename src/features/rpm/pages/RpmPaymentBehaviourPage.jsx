import { fmtCompact, formatIndian } from "@/lib/format";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmPaymentBehaviour } from "@/features/rpm/api";

const n = (key, label, group) => ({ key, label, group, fmt: "int" });
const PAY = [n("due", "EMIs due"), { key: "amount", label: "Disbursed", fmt: "lakh" },
  n("before", "Before due date", "Paid"), n("on_due", "On due date", "Paid"), n("late_1_7", "1–7 days late", "Paid"),
  n("late_8_15", "8–15 late", "Paid"), n("late_16_30", "16–30 late", "Paid"), n("late_30p", "Over 30 late", "Paid"),
  n("unpaid_0_30", "Up to 30 days", "Still unpaid"), n("unpaid_30p", "Over 30 days", "Still unpaid"), n("partial", "Part paid", "Still unpaid"),
  { key: "on_time_pct", label: "On time %", fmt: "pct" }, { key: "dpd_1_30_pct", label: "1–30 days overdue %", fmt: "pct" },
  { key: "dpd_30p_pct", label: "Over 30 days %", fmt: "pct" }, n("overdue_customers", "Overdue customers"),
  { key: "overdue_amount", label: "Overdue amount", fmt: "lakh" }];

export default function RpmPaymentBehaviourPage() {
  const rpmF = useRpmFilter();
  const q = useRpmPaymentBehaviour(rpmF.filter);
  const d = q.data;
  const o = d?.overall;
  const table = (title, label, rows, extra = [], more = {}) => (
    <ClassTable title={title} totalRow={false} loading={q.isPending} error={q.error} columns={[{ key: "label", label, fmt: "text" }, ...extra, ...PAY]}
      rows={rows} rowKey={(r) => `${r.source || ""}|${r.label}`} empty="No EMI fell due in this range." {...more} />
  );
  return (
    <ReportPage title="How EMIs were paid" q={q} rpmF={rpmF} endpoints={["/rpm/reports/payment-behaviour"]}
      intro="By due date. Every loan has one EMI, so this is also first-EMI behaviour. EMIs not yet due are never counted as unpaid.">
      {table("By customer type", "Customer", d && (o ? [...d.by_type, o] : []), [],
        { subtitle: o ? `${formatIndian(o.due)} EMIs due · ${o.on_time_pct ?? 0}% paid on time · ${fmtCompact(o.overdue_amount)} overdue from ${formatIndian(o.overdue_customers)} customers` : "" })}
      {table("By lender", "Lender", d?.by_lender)}
      {table("By source", "Source", d?.by_source)}
      {table("By campaign", "Campaign", d?.by_campaign, [{ key: "source", label: "Source", fmt: "text" }],
        { note: "Loans whose link had no usable campaign name are left out.", empty: "No campaign names on these loans." })}
    </ReportPage>
  );
}
