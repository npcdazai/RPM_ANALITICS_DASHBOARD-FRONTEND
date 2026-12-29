import { formatIndian } from "@/lib/format";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmFeeAttempts, useRpmFeeAttribution, useRpmPaymentBehaviour, useRpmProfile } from "@/features/rpm/api";

export default function RpmSourceQualityPage() {
  const rpmF = useRpmFilter();
  const p = useRpmProfile(rpmF.filter);
  const at = useRpmFeeAttribution(rpmF.filter);
  const tr = useRpmFeeAttempts(rpmF.filter);
  const pay = useRpmPaymentBehaviour(rpmF.filter);
  const a = at.data;
  const t = tr.data;
  const tried = [{ key: "customers", label: "Tried to pay", fmt: "int" }, { key: "attempts", label: "Attempts", fmt: "int" },
    { key: "paid", label: "Paid", fmt: "int" }, { key: "paid_pct", label: "Paid %", fmt: "pct" }, { key: "not_paid", label: "Did not pay", fmt: "int" },
    { key: "tried3", label: "3+ tries in a day, not paid", fmt: "int" }];
  return (
    <ReportPage title="Source quality" q={p} rpmF={rpmF}
      endpoints={["/rpm/reports/profile", "/rpm/reports/fee-attribution", "/rpm/reports/fee-attempts", "/rpm/reports/payment-behaviour"]}
      intro="Which sources bring customers who get approved, borrow and repay.">
      <ClassTable title="Customers and loans by source" totalRow={false} loading={p.isPending} error={p.error}
        subtitle={p.data ? `${formatIndian(p.data.applications)} applications, by application date` : ""}
        note="Average score is CRIF. Salaried and income shares use the customer’s own answers, where given."
        columns={[{ key: "segment", label: "Source", fmt: "text" }, { key: "applications", label: "Applications", fmt: "int" },
          { key: "approved", label: "Approved", fmt: "int" }, { key: "approval_pct", label: "Approved %", fmt: "pct" },
          { key: "disbursed", label: "Disbursed", fmt: "int" }, { key: "disbursal_pct", label: "Disbursed %", fmt: "pct" },
          { key: "amount", label: "Amount", fmt: "lakh" }, { key: "avg_ticket", label: "Average ticket", fmt: "amt" },
          { key: "avg_score", label: "Average score", fmt: "int", group: "Customer" }, { key: "salaried_pct", label: "Salaried %", fmt: "pct", group: "Customer" },
          { key: "income_25k_pct", label: "Income above ₹25,000 %", fmt: "pct", group: "Customer" }]}
        rows={p.data?.by_source} rowKey={(r) => r.segment} />
      <ClassTable title="Repayment by source" totalRow={false} loading={pay.isPending} error={pay.error}
        subtitle="Loans whose EMI fell due in the range"
        columns={[{ key: "label", label: "Source", fmt: "text" }, { key: "due", label: "EMIs due", fmt: "int" }, { key: "amount", label: "Disbursed", fmt: "lakh" },
          { key: "on_time_pct", label: "On time %", fmt: "pct" }, { key: "dpd_1_30_pct", label: "1–30 days overdue %", fmt: "pct" },
          { key: "dpd_30p_pct", label: "Over 30 days %", fmt: "pct" }, { key: "overdue_customers", label: "Overdue customers", fmt: "int" },
          { key: "overdue_amount", label: "Overdue amount", fmt: "lakh" }]}
        rows={pay.data?.by_source} rowKey={(r) => r.label} empty="No EMI fell due in this range." />
      <ClassTable title="30-day source rule" loading={at.isPending} error={at.error}
        subtitle={a ? `${formatIndian(a.fees)} fees paid · ${a.in_window_pct ?? 0}% within ${a.days} days of sign-up · ${formatIndian(a.post_window)} after the window` : ""}
        note="The original source is the customer’s first journey and is never overwritten. A fee paid more than 30 days after sign-up is “After the window”. The lead explorer shows the source of each customer."
        columns={[{ key: "source", label: "Original source", fmt: "text" }, { key: "fees", label: "Fees paid", fmt: "int" },
          { key: "amount", label: "Fee amount", fmt: "amt" }, { key: "in_window", label: "Credited to source", fmt: "int", pctOf: "fees", pctLabel: "Credited %" },
          { key: "post_window", label: "After the window", fmt: "int" }, { key: "no_source", label: "No source", fmt: "int" },
          { key: "other_source_now", label: "Came back via another source", fmt: "int" }, { key: "repeat_fees", label: "From repeat customers", fmt: "int" }]}
        rows={a?.rows} rowKey={(r) => r.source} />
      <ClassTable title="Fee payment attempts by source" totalRow={false} loading={tr.isPending} error={tr.error}
        subtitle={t?.overall ? `${formatIndian(t.overall.customers)} customers tried, ${formatIndian(t.overall.paid)} paid (${t.overall.paid_pct ?? 0}%)` : ""}
        columns={[{ key: "source", label: "Source", fmt: "text" }, ...tried]}
        rows={t && (t.overall ? [...t.by_source, { ...t.overall, source: "All sources" }] : [])} rowKey={(r) => r.source} />
      <ClassTable title="Fee payment attempts by day" totalRow={false} loading={tr.isPending} error={tr.error} maxHeight={420}
        columns={[{ key: "day", label: "Day", fmt: "date" }, ...tried]} rows={t && [...t.by_day].reverse()} rowKey={(r) => r.day} />
    </ReportPage>
  );
}
