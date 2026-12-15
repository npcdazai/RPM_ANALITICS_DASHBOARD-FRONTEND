import { CalendarCheck, Clock, HandCoins, Landmark, Repeat2 } from "lucide-react";
import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import CTable from "../components/CTable";
import { Stack100 } from "../components/Charts";
import { Card, Cards, Empty, Section, Seg } from "../components/ui";
import { useCollMany } from "../api";
import { setCollFilters } from "../lib/filters";
import { fmtD, fmtM, L, ML, N, P } from "../lib/format";

/*
 * Payments & auto-debit (port of buildPay, QuickMoney only): eNACH presentment
 * results, collection timing buckets, payment mode and method, per due month /
 * date as of the as-of date.
 */

const TIMING_COLORS = {
  "Before due date": "#087f73", "On due date": "#3f9e8f", "1–7 days late": "#e9a652", "8–15 days late": "#c05a2f",
  "16–30 days late": "#b4442b", "31–60 days late": "#8f2f1f", "61–90 days late": "#6b2216", "91+ days late": "#3d130c",
  "Closed without payment record": "#8796a8",
};
const PALETTE = ["#00457F", "#2F8EE0", "#FFA723", "#EC6206", "#9A3D08", "#7FB8EA", "#8796a8", "#003663"];
const pc = (v, d) => (d ? (100 * v) / d : null);
const cell = (v, d) => (
  <span className="inline-flex flex-col items-end leading-tight">{L(v)}<span className="text-[11px] text-gray-400">{P(pc(v, d))}</span></span>
);

function PaymentsView({ f }) {
  const isM = f.paymode === "month", kind = isM ? "month" : "day", a = f.asof;
  const base = { kind, from: f.from, to: f.to, asof: a, lender: f.lender, exact: 1 };
  const q = useCollMany([["payments", base], ["autodebit", base]]);
  return (
    <Loader q={q}>
      {([Pm, Ad]) => {
        if (!Pm.rows.length) return <Empty>No EMIs fall due in this range on or before the as-of date.</Empty>;
        const lab = (k) => (isM ? fmtM(k) : fmtD(k));
        const T = Pm.rows.reduce((o, r) => {
          o.amt += r.amt; o.paidAmt += r.paidAmt; o.count += r.count;
          for (const g of ["timing", "mode", "method"]) for (const [k, v] of Object.entries(r[g] || {})) o[g][k] = (o[g][k] || 0) + v;
          return o;
        }, { amt: 0, paidAmt: 0, count: 0, timing: {}, mode: {}, method: {} });
        const rows = Pm.rows.map((r) => ({ ...r, rid: r.key, label: lab(r.key) }));
        const total = { ...T, label: "Total" };
        const tcols = [
          { h: "EMI amount (₹ L)", v: (r) => r.amt, f: L, x: "L" }, { h: "Collected (₹ L)", v: (r) => r.paidAmt, f: L, x: "L" },
          ...Pm.timing.filter((k) => (T.timing[k] || 0) > 0 || !k.startsWith("Closed"))
            .map((k) => ({ h: `${k} (₹ L)`, v: (r) => (r.timing || {})[k] || 0, f: (v, r) => cell(v, r.paidAmt), x: "L" })),
        ];
        const early = (T.timing["Before due date"] || 0) + (T.timing["On due date"] || 0);
        const closed = T.timing["Closed without payment record"] || 0;
        const mcols = [{ h: "Collected (₹ L)", v: (r) => r.paidAmt, f: L, x: "L" },
          ...Pm.modes.map((k) => ({ h: `${k} (₹ L)`, v: (r) => (r.mode || {})[k] || 0, f: (v, r) => cell(v, r.paidAmt), x: "L" }))];
        const mtcols = [{ h: "Collected (₹ L)", v: (r) => r.paidAmt, f: L, x: "L" },
          ...Pm.methods.map((k) => ({ h: `${k} (₹ L)`, v: (r) => (r.method || {})[k] || 0, f: (v, r) => cell(v, r.paidAmt), x: "L" }))];
        // auto-debit (QuickMoney presentments)
        const g = (r, k) => (r.qm ? r.qm[k] : null);
        const acols = [
          { h: "EMIs due (count)", v: (r) => g(r, "due"), f: N, x: "N" },
          { h: "Presented (count)", v: (r) => g(r, "presented"), f: N, x: "N" },
          { h: "Success (count)", v: (r) => g(r, "presentedOk"), f: N, x: "N" },
          { h: "Failed / bounced (count)", v: (r) => g(r, "failed"), f: (v) => <span className="text-red-800 font-bold">{N(v)}</span>, x: "N" },
          { h: "Cancelled (count)", v: (r) => g(r, "cancelled"), f: N, x: "N" },
          { h: "Success rate (%)", v: (r) => (r.qm && r.qm.presented ? (100 * r.qm.presentedOk) / r.qm.presented : null), f: (v) => <b>{P(v)}</b>, x: "P" },
          { h: "Debited (₹ L)", v: (r) => g(r, "successAmt"), f: L, x: "L" },
        ];
        const adRows = Ad.rows.map((r) => ({ ...r, rid: r.key, label: lab(r.key) }));
        const xs = Ad.rows.map((r) => r.qm).filter(Boolean);
        const qT = xs.length ? Object.fromEntries(Object.keys(xs[0]).map((k) => [k, xs.some((x) => x[k] == null) ? null : xs.reduce((s, x) => s + x[k], 0)])) : null;
        const adTot = { label: "Total", qm: qT };
        const okRate = qT && qT.presented ? (100 * qT.presentedOk) / qT.presented : null;
        const tSeries = Pm.timing.filter((k) => (T.timing[k] || 0) > 0).map((k) => ({ name: k, color: TIMING_COLORS[k] || "#8796a8", v: rows.map((r) => (r.timing || {})[k] || 0) }));
        const mSeries = Pm.modes.map((k, i) => ({ name: k, color: PALETTE[i % PALETTE.length], v: rows.map((r) => (r.mode || {})[k] || 0) }));
        const reasons = (Ad.reasons || []).map((r) => ({ ...r, rid: r.reason, label: r.reason }));
        const nach = T.mode["Auto-debit (eNACH)"] || 0;
        return (
          <>
            <Cards>
              <Card title="Collected (₹)" icon={HandCoins} tone="good" value={ML(T.paidAmt)} sub={`${P(pc(T.paidAmt, T.amt))} of ${ML(T.amt)} due · ${N(T.count)} EMIs (count)`} />
              <Card title="Paid by the due date (₹)" icon={CalendarCheck} value={ML(early)} sub={`${P(pc(early, T.paidAmt))} of collected · before or on the due date`} />
              <Card title="Paid late (₹)" icon={Clock} tone="warn" value={ML(T.paidAmt - early - closed)} sub={`${P(pc(T.paidAmt - early - closed, T.paidAmt))} of collected · after the due date`} />
              <Card title="Auto-debit collected (₹)" icon={Repeat2} value={ML(nach)} sub={`${P(pc(nach, T.paidAmt))} of collected`} />
              {qT && <Card title="Auto-debit success (%)" icon={Landmark} tone={okRate < 50 ? "bad" : ""} value={P(okRate)}
                sub={`${N(qT.presentedOk)} of ${N(qT.presented)} presented (count) · ${N(qT.failed)} failed`} />}
            </Cards>
            <Section title={`Auto-debit (eNACH) results by due ${isM ? "month" : "date"}`}
              tools={<Seg size="sm" label="Grain" value={f.paymode} onChange={(v) => setCollFilters({ paymode: v })} options={[["month", "By month"], ["day", "By date"]]} />}
              note="Every auto-debit presented on the EMI, with its result (latest presentment per loan). The bank does not send a failure reason for most bounces.">
              <CTable id="autodebit" name="Auto-debit results" first={isM ? "Due month" : "Due date"} cols={acols} rows={adRows} total={adTot} />
              {reasons.length > 0 && (
                <CTable id="adreasons" name="Auto-debit failures by bank status" first="Bank status (failed presentments)" maxHeight="320px"
                  cols={[{ h: "Failed (count)", v: (r) => r.count, f: N, x: "N" }]} rows={reasons} />
              )}
            </Section>
            <Section title="When EMIs were paid (collection timing)"
              note={`Money collected against the EMIs of each due ${isM ? "month" : "date"}, by how many days before or after the due date it was paid (IST dates). Each cell: ₹ Lakhs and, below it, % of the collected amount.`}>
              <CTable id="timing" name="Collection timing" first={isM ? "Due month" : "Due date"} cols={tcols} rows={rows} total={total} />
              <Stack100 labels={rows.map((r) => r.label)} series={tSeries} />
            </Section>
            <Section title="How EMIs were paid (payment mode)"
              note="Auto-debit (eNACH) = debited from the bank account by the mandate · App / web payment = paid in the app or website · Payment link = paid through a collection link (EasyCollect) · Closed without payment record = loan closed by the lender with no payment in our records.">
              <CTable id="mode" name="Payment mode" first={isM ? "Due month" : "Due date"} cols={mcols} rows={rows} total={total} />
              <Stack100 labels={rows.map((r) => r.label)} series={mSeries} />
              <h4 className="text-sm font-bold text-gray-800 pt-2">Payment method</h4>
              <CTable id="method" name="Payment method" first={isM ? "Due month" : "Due date"} cols={mtcols} rows={rows} total={total} />
            </Section>
          </>
        );
      }}
    </Loader>
  );
}

export default function PaymentsTab() {
  return <CollectionsShell title="Payments & auto-debit">{(f) => <PaymentsView f={f} />}</CollectionsShell>;
}
