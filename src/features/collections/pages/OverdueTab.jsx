import { AlertOctagon, AlertTriangle } from "lucide-react";
import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import CTable from "../components/CTable";
import { Card, Cards, Section } from "../components/ui";
import { useCollMany } from "../api";
import { fmtD, fmtDY, L, minD, ML, N, P, sum } from "../lib/format";

/* Overdue tab (port of buildDpd): EMIs of the due range not fully paid as of the as-of date, by days past due. */

function OverdueView({ f }) {
  const q = useCollMany([["dpd", { asof: f.asof, from: f.from, to: f.to, lender: f.lender }]]);
  return (
    <Loader q={q}>
      {([D]) => {
        const t = sum(D.now), npa = D.now[D.now.length - 1];
        const rows = D.now.map((r) => ({ ...r, rid: r.key, label: r.key }));
        const cols = [
          { h: "EMIs not fully paid (count)", v: (r) => r.recvCount, f: N, x: "N" },
          { h: "Unpaid (₹ L)", v: (r) => r.recvAmt, f: L, x: "L" },
          { h: "Share of unpaid (%)", v: (r) => (t.recvAmt ? (100 * r.recvAmt) / t.recvAmt : null), f: P, x: "P" },
        ];
        return (
          <>
            <Cards>
              <Card title="Unpaid EMI balance (₹)" icon={AlertTriangle} tone="warn" value={ML(t.recvAmt)} sub={`${N(t.recvCount)} EMIs (count) not fully paid`} />
              <Card title="75+ DPD (NPA) balance (₹)" icon={AlertOctagon} tone="bad" value={ML(npa?.recvAmt)} sub={`${P(t.recvAmt ? (100 * npa.recvAmt) / t.recvAmt : null)} of the unpaid balance`} />
            </Cards>
            <Section title={`Overdue position as of ${fmtDY(f.asof)}`}
              note={`EMIs due ${fmtD(f.from)} – ${fmtD(minD(f.to, f.asof))} (the selected due date range) that are not fully paid as of ${fmtD(f.asof)}. Days past due = days since the EMI due date. Widen the range to include older dues.`}>
              <CTable id="dpd_now" name="Overdue position" first="Days past due" cols={cols} rows={rows} total={{ ...t, label: "Total" }} />
            </Section>
          </>
        );
      }}
    </Loader>
  );
}

export default function OverdueTab() {
  return <CollectionsShell title="Overdue">{(f) => <OverdueView f={f} />}</CollectionsShell>;
}
