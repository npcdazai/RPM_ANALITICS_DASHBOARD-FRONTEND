import { formatIndian, fmtCompact } from "@/lib/format";
import ClassTable from "@/features/rpm/components/ClassTable";
import {
  useRpmApiFailures, useRpmBacklog, useRpmDeclineSplit, useRpmRejectionCategories, useRpmSegments, useRpmTagQuality, useRpmTurnaround,
} from "@/features/rpm/api";

/* Tables added for the 29-Dec-2026 issue list. Each loads on its own, so a slow
   one never holds up the page it sits on. */

const days = (v) => (v == null ? "–" : `${v} ${Number(v) === 1 ? "day" : "days"}`);

/** Days to money, per lender. The overall row is the server's own median. */
export function TurnaroundTable({ filter }) {
  const q = useRpmTurnaround(filter);
  const o = q.data?.overall;
  const rows = q.data && (o ? [...q.data.by_lender, o] : []);
  const day = (key, label, group) => ({ key, label, group, fmt: "dec", render: (r) => days(r[key]) });
  return (
    <ClassTable title="Time to disbursal" totalRow={false}
      subtitle={o ? `Half of all loans were paid out within ${days(o.app_p50)} of applying; ${o.same_day_pct}% on the same day`
        : "Whole days, by disbursal date"}
      note="Whole days only: the database keeps a disbursal date, not a time. Fee timing covers loans whose borrower paid an assessment fee in the 60 days before."
      columns={[
        { key: "lender", label: "Lender", fmt: "text" },
        { key: "loans", label: "Disbursed", fmt: "int" },
        { key: "same_day", label: "Same day", fmt: "int", pctOf: "loans", pctLabel: "%", group: "From application" },
        { key: "next_day", label: "Next day", fmt: "int", group: "From application" },
        { key: "over_3d", label: "Over 3 days", fmt: "int", group: "From application" },
        day("app_p50", "Half within", "From application"), day("app_p90", "90% within", "From application"),
        day("af_p50", "Half within", "From fee payment"), day("af_p90", "90% within", "From fee payment"),
      ]}
      rows={rows} rowKey={(r) => r.lender} loading={q.isPending} error={q.error}
      empty="No disbursals in this range." />
  );
}

/** Approved loans waiting for money, by step, lender and age. */
export function BacklogTable({ filter }) {
  const q = useRpmBacklog(filter);
  const d = q.data;
  return (
    <ClassTable title="Approved but not paid out"
      subtitle={d ? `${formatIndian(d.total)} loans · ${fmtCompact(d.amount)} · ${formatIndian(d.stale)} are 90+ days old (${fmtCompact(d.stale_amount)})` : "As of now"}
      note="As of now, not filtered by the dates above. Age is counted from the application date."
      columns={[
        { key: "stage", label: "Waiting at", fmt: "text" },
        { key: "lender", label: "Lender", fmt: "text" },
        { key: "d0_2", label: "0–2 days", fmt: "int", group: "Age" },
        { key: "d3_14", label: "3–14", fmt: "int", group: "Age" },
        { key: "d15_30", label: "15–30", fmt: "int", group: "Age" },
        { key: "d31_90", label: "31–90", fmt: "int", group: "Age" },
        { key: "d90_plus", label: "90+", fmt: "int", group: "Age", pctOf: "total", pctLabel: "90+ %" },
        { key: "total", label: "Loans", fmt: "int" },
        { key: "amount", label: "Amount", fmt: "lakh" },
      ]}
      rows={d?.rows} rowKey={(r) => `${r.status}|${r.lender}`} loading={q.isPending} error={q.error}
      empty="Nothing is waiting." />
  );
}

/** Borrowers of the loans disbursed in range: employment, income, CRIF score. */
export function SegmentTables({ filter }) {
  const q = useRpmSegments(filter);
  const d = q.data;
  const table = (title, label, rows, subtitle) => (
    <ClassTable title={title} subtitle={subtitle}
      columns={[
        { key: "segment", label, fmt: "text" },
        { key: "loans", label: "Loans", fmt: "int", share: true, shareLabel: "Share" },
        { key: "amount", label: "Disbursed", fmt: "lakh" },
        { key: "avg_ticket", label: "Avg ticket", fmt: "rupee", total: (_, t) => (t.loans ? t.amount / t.loans : null) },
        { key: "overdue", label: "Overdue now", fmt: "int", pctOf: "loans", pctLabel: "Overdue %" },
      ]}
      rows={rows} rowKey={(r) => r.segment} loading={q.isPending} error={q.error}
      empty="No disbursals in this range." />
  );
  return (
    <div className="space-y-4">
      {table("By employment", "Employment", d?.employment, "What the customer told us at KYC")}
      {table("By monthly income", "Income", d?.income, "What the customer told us at KYC")}
      {table("By CRIF score", "CRIF score", d?.crif,
        d ? `${d.scored_pct ?? 0}% of these loans have a CRIF score (checks began 12-Nov-2026)` : "Latest CRIF check")}
    </div>
  );
}

/** Technical failures kept apart from real refusals. */
export function DeclineSplitTable({ filter }) {
  const q = useRpmDeclineSplit(filter);
  return (
    <ClassTable title="Real refusal or technical failure?"
      subtitle="KYC-stage rejections by the day KYC started, split by the error the lender's system returned"
      note="A technical failure is not a credit decision: these customers can be sent again."
      columns={[
        { key: "label", label: "Type", fmt: "text" },
        { key: "internal", label: "Marked internal", fmt: "int" },
        { key: "by_lender", label: "Marked by lender", fmt: "int" },
        { key: "n", label: "Total", fmt: "int", share: true, shareLabel: "%" },
      ]}
      rows={q.data && (q.data.total ? q.data.rows : [])} rowKey={(r) => r.key} loading={q.isPending} error={q.error}
      empty="No KYC rejections in this range." />
  );
}

const KIND = { Technical: "bg-red-50 text-red-700", "Lender limit reached": "bg-amber-50 text-amber-800", Refused: "bg-gray-100 text-gray-600" };

/** The lenders' own messages on failed calls. */
export function CallFailuresTable({ lender }) {
  const q = useRpmApiFailures();
  const pick = String(lender || "").split(",").map((x) => x.trim()).filter(Boolean);
  const rows = q.data && q.data.filter((r) => !pick.length || pick.includes(r.lender));
  return (
    <ClassTable title="Why calls failed: last 24 hours" totalRow={false}
      subtitle="The lender's own message, most frequent first. Many calls for few applications means the same request is being retried."
      columns={[
        { key: "lender", label: "Lender", fmt: "text" },
        { key: "api_name", label: "API", fmt: "text" },
        { key: "kind", label: "Type", fmt: "text",
          render: (r) => <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${KIND[r.kind] || KIND.Refused}`}>{r.kind}</span> },
        { key: "message", label: "Message", fmt: "text" },
        { key: "status_code", label: "Code", fmt: "text" },
        { key: "calls", label: "Calls", fmt: "int" },
        { key: "applications", label: "Applications", fmt: "int" },
      ]}
      rows={rows} rowKey={(r) => `${r.lender}|${r.api_name}|${r.status_code}|${r.message}`}
      loading={q.isPending} error={q.error} empty="No failed calls in the last 24 hours." />
  );
}

/** Campaign links that still carry the template's placeholder text. */
export function TagQualityTable({ filter }) {
  const q = useRpmTagQuality(filter);
  const d = q.data;
  return (
    <ClassTable title="Campaign links to fix"
      subtitle={d ? `${formatIndian(d.bad_campaign)} of ${formatIndian(d.visits)} visits (${d.bad_campaign_pct ?? 0}%) carry a leftover tag such as "xyz", "def" or "Month"` : "Leftover template tags"}
      note="These visits cannot be credited to a campaign. The fix is in the link sent to the customer: put the real campaign name in utm_campaign."
      columns={[
        { key: "partner", label: "Partner", fmt: "text" },
        { key: "campaign", label: "utm_campaign in the link", fmt: "text" },
        { key: "visits", label: "Visits", fmt: "int" },
        { key: "pct", label: "% of all visits", fmt: "pct", total: "sum" },
      ]}
      rows={d?.rows} rowKey={(r) => `${r.partner}|${r.campaign}`} loading={q.isPending} error={q.error}
      empty="Every link in this range carries a real campaign name." />
  );
}

/** Every rejected journey in the BRD's categories. */
export function RejectionCategoriesTable({ filter }) {
  const q = useRpmRejectionCategories(filter);
  return (
    <ClassTable title="Rejections by category" loading={q.isPending} error={q.error}
      subtitle={q.data ? `${formatIndian(q.data.total)} rejected journeys, by the day of the rejection` : ""}
      note="The category is read from the recorded reason. “Our rules” are rejections made by RapidMoney before or on behalf of the lender."
      columns={[
        { key: "category", label: "Category", fmt: "text" },
        { key: "ours", label: "Our rules", fmt: "int" },
        { key: "lender", label: "Lender", fmt: "int" },
        { key: "n", label: "Total", fmt: "int", share: true, shareLabel: "%" },
        { key: "example", label: "Most common reason", fmt: "text" },
      ]}
      rows={q.data?.rows} rowKey={(r) => r.category} empty="No rejections in this range." />
  );
}
