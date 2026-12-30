import ClassTable from "@/features/rpm/components/ClassTable";
import FlowStrip, { FLOW_COLS, FLOW_RATE_COLS, FlowByLeadType, withRates } from "@/features/rpm/components/FlowStrip";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmCohortPay, useRpmFlowBySource } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { shortRange, withRepayment } from "@/features/rpm/lib/flow";

const pct = (a, b) => (b ? (100 * a) / b : null);
const PAY = [
  { key: "due", label: "Loans due", fmt: "int", group: "Repayment" },
  { key: "on_time_pct", label: "On time %", fmt: "pct", ratio: ["on_time", "due"], group: "Repayment" },
  { key: "overdue", label: "Overdue", fmt: "int", group: "Repayment" },
  { key: "overdue_pct", label: "Overdue %", fmt: "pct", ratio: ["overdue", "due"], group: "Repayment" },
  { key: "npa", label: "NPA", fmt: "int", group: "Repayment" },
  { key: "overdue_amount", label: "Overdue ₹", fmt: "amt", group: "Repayment" },
];

/** Every channel in one row, from sign-up to repayment: the page for partner feedback. */
export default function RpmChannelHubPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const ok = shortRange(filter);
  const src = useRpmFlowBySource(filter, ok);
  const pay = useRpmCohortPay({ ...filter, channel: undefined }, ok);
  const rows = src.data && withRates(withRepayment(src.data.rows, pay.data?.dims?.source?.rows))
    .map((r) => ({ ...r, on_time_pct: pct(r.on_time, r.due), overdue_pct: pct(r.overdue, r.due) }));
  return (
    <ReportPage title="Channels" q={src} rpmF={rpmF} endpoints={["/rpm/flow/by-source"]}
      support={{ channel: "This page compares the channels, so it is not channel-filtered." }}
      intro="Which channel brings customers, how many of them get a loan, and whether they pay it back.">
      <FlowStrip filter={{ ...filter, channel: "" }} />
      {!ok && <p className="card p-5 text-sm text-gray-600">Pick up to 93 days to compare channels.</p>}
      {ok && (
        <>
          <FlowByLeadType filter={filter} />
          <ClassTable title="Every channel, sign-up to repayment" maxHeight={640} loading={src.isPending} error={src.error}
            subtitle={pay.isPending ? "Repayment columns are loading…" : "Click a column to sort. Totals equal the cards above."}
            note="Sign-ups to rejected: counted on the day each step happened. Repayment: loans whose due date fell in the same dates, so they are earlier loans of that channel. A dash under Conversion means more than 100%: those customers signed up earlier, came through another source, or pay no fee."
            columns={[{ key: "source", label: "Source", fmt: "text" }, { key: "lead_type", label: "Brought by", fmt: "text", nowrap: true },
              ...FLOW_COLS.map((c) => ({ ...c, group: "Business" })), ...FLOW_RATE_COLS, ...PAY]}
            rows={rows} rowKey={(r) => r.source} filename="rpm_channels.xlsx" />
        </>
      )}
    </ReportPage>
  );
}
