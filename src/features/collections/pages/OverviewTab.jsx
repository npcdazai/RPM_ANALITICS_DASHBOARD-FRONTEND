import { useContext } from "react";
import { AlertTriangle, CalendarClock, HandCoins, IndianRupee } from "lucide-react";
import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import { DuesBars } from "../components/Charts";
import { Callout, Card, Cards, Empty, ExcelButton, FreshRepeat, MixBar, Section } from "../components/ui";
import { ExportCtx, useRegisterExport } from "../components/exportCtx";
import { useCollMany } from "../api";
import { fmtD, fmtM, L, me, minD, ML, ms, N, P, pct, sum } from "../lib/format";
import { downloadTables } from "../lib/xlsx";
import { XL } from "../lib/table";

/* Overview tab: headline cards (with fresh / repeat), dues by lender, largest unpaid days, lender comparison. */

const METRICS = [
  { label: "Loans due (count)", v: (r) => r.count, f: N, x: "N" },
  { label: "EMI amount (₹ L)", v: (r) => r.amt, f: L, x: "L" },
  { label: "Collected (₹ L)", v: (r) => r.paidAmt, f: L, x: "L" },
  { label: "Unpaid (₹ L)", v: (r) => r.recvAmt, f: L, x: "L" },
  { label: "% unpaid", v: (r) => pct(r), f: (v) => <b>{P(v)}</b>, x: "P" },
  { label: "Collected vs unpaid", v: () => null, f: (v, r) => <MixBar collected={r.paidAmt} unpaid={r.recvAmt} />, noxl: true },
];

/** Metric rows × (lender Fresh / Repeat …, QM Total) — port of the portal's entity × lender table, QuickMoney only. */
function LenderTable({ lenders, fresh, repeat, total }) {
  const ctx = useContext(ExportCtx);
  const blocks = lenders.map((lr) => ({ k: lr.key, f: fresh.find((x) => x.key === lr.key), r: repeat.find((x) => x.key === lr.key) }));
  const cols = [...blocks.flatMap((b) => [{ n: b.f, xh: `${b.k} Fresh`, first: true }, { n: b.r, xh: `${b.k} Repeat` }]), { n: total, xh: "QM Total", tot: true }];
  const xr = METRICS.filter((m) => !m.noxl);
  const spec = {
    name: "Lender comparison",
    head: ["Metric", ...cols.map((c) => c.xh)],
    rows: xr.map((m) => [m.label, ...cols.map((c) => (c.n ? XL[m.x](m.v(c.n)) : null))]),
    kinds: xr.map(() => ""), rkinds: xr.map((m) => m.x), xkinds: ["S", ...cols.map(() => "S")],
    groups: [{ t: "QuickMoney", g: "c1", span: cols.length, dark: "1F3F6B" }],
  };
  useRegisterExport("ov_lender", spec);
  const th = "px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-center whitespace-nowrap";
  const sep = "border-l-2 border-primary-200";
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <ExcelButton onClick={() => downloadTables(`Collections_Lender_comparison${ctx?.tag || ""}.xlsx`, [spec], ctx?.meta || [])} />
      </div>
      <div className="overflow-auto rounded-xl border border-gray-100 scrollbar-thin">
        <table className="w-full text-sm border-separate border-spacing-0 [&_td]:border-b [&_td]:border-gray-100">
          <thead>
            <tr>
              <th rowSpan={3} scope="col" className={`${th} sticky left-0 z-[2] bg-primary-50 text-primary-700 text-left border-r-4 border-primary-900`}>Metric</th>
              <th colSpan={cols.length} scope="colgroup" className={`${th} bg-primary-700 text-white text-sm`}>QuickMoney</th>
            </tr>
            <tr>
              {blocks.map((b) => <th key={b.k} colSpan={2} scope="colgroup" className={`${th} ${sep} bg-primary-100 text-primary-900`}>{b.k}</th>)}
              <th rowSpan={2} scope="col" className={`${th} ${sep} bg-primary-600 text-white`}>QM Total</th>
            </tr>
            <tr>
              {blocks.map((b) => [
                <th key={`${b.k}f`} scope="col" className={`${th} ${sep} bg-primary-50 text-gray-500 font-medium normal-case text-right`}>Fresh</th>,
                <th key={`${b.k}r`} scope="col" className={`${th} bg-primary-50 text-gray-500 font-medium normal-case text-right`}>Repeat</th>,
              ])}
            </tr>
          </thead>
          <tbody>
            {METRICS.map((m) => (
              <tr key={m.label}>
                <th scope="row" className="sticky left-0 z-[1] bg-white px-3 py-2 text-left font-semibold text-gray-800 whitespace-nowrap border-r-4 border-primary-900">{m.label}</th>
                {cols.map((c, j) => (
                  <td key={j} className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${c.first ? sep : ""} ${c.tot ? `${sep} bg-primary-50 font-bold text-gray-900` : "text-gray-700"}`}>
                    {c.n ? m.f(m.v(c.n), c.n) : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OverviewView({ f }) {
  const { from, to, asof: a, today: T0, lender } = f;
  const p = (x) => ({ lender, ...x });
  const upEnd = me(to);
  const upStart = T0 > ms(to) ? T0 : ms(to);
  const hasUp = upEnd >= T0;
  const day = { kind: "day", from, to: minD(to, a), asof: a };
  const sp = { by: "lender", from, to, asof: a };
  const uw = { start: upStart, end: upEnd, asof: T0 };
  const q = useCollMany([
    ["rows", p(day)], ["rows", p({ ...day, client: "fresh" })], ["rows", p({ ...day, client: "repeat" })],
    ["split", p(sp)], ["split", p({ ...sp, client: "fresh" })], ["split", p({ ...sp, client: "repeat" })],
    ...(hasUp ? [["duewindow", p(uw)], ["duewindow", p({ ...uw, client: "fresh" })], ["duewindow", p({ ...uw, client: "repeat" })]] : []),
  ]);
  return (
    <Loader q={q}>
      {([rows, rF, rR, lenders, lF, lR, up, upF, upR]) => {
        if (!rows.length) return <Empty>No EMIs fall due in this range on or before the as-of date.</Empty>;
        const tot = sum(rows), tF = sum(rF), tR = sum(rR);
        const top3 = [...rows].sort((x, y) => y.recvAmt - x.recvAmt).slice(0, 3);
        let upCard;
        if (!hasUp) upCard = <Card title="Upcoming dues this month (₹)" icon={CalendarClock} value={ML(0)} sub={`${fmtM(to)} is already over (today is ${fmtD(T0)})`} />;
        else if (!up.count) upCard = <Card title="Upcoming dues this month (₹)" icon={CalendarClock} value={ML(0)} sub={`no EMIs due ${fmtD(upStart)} – ${fmtD(upEnd)}`} />;
        else {
          upCard = (
            <Card title="Upcoming dues this month (₹)" icon={CalendarClock} value={ML(up.amt)}
              sub={`${N(up.count)} EMIs (count) due ${fmtD(upStart)} – ${fmtD(upEnd)} (incl. ${upStart === T0 ? "today" : fmtD(upStart)}) · ${ML(up.toCollect)} still to collect`}>
              <FreshRepeat f={upF.amt} r={upR.amt} />
            </Card>
          );
        }
        return (
          <>
            <Cards>
              <Card title="EMI due (₹)" icon={IndianRupee} value={ML(tot.amt)} sub={`${N(tot.count)} EMIs (count) due ${fmtD(from)} – ${fmtD(minD(to, a))}`}>
                <FreshRepeat f={tF.amt} r={tR.amt} />
              </Card>
              <Card title="Collected (₹)" icon={HandCoins} tone="good" value={ML(tot.paidAmt)} sub={`${P(100 - pct(tot))} of the amount due`}>
                <FreshRepeat f={tF.paidAmt} r={tR.paidAmt} pf={100 - pct(tF)} pr={100 - pct(tR)} />
              </Card>
              <Card title="Unpaid (₹)" icon={AlertTriangle} tone="warn" value={ML(tot.recvAmt)} sub={`${N(tot.recvCount)} EMIs (count) not fully paid · ${P(pct(tot))}`}>
                <FreshRepeat f={tF.recvAmt} r={tR.recvAmt} pf={pct(tF)} pr={pct(tR)} />
              </Card>
              {upCard}
            </Cards>
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              <div className="xl:col-span-2">
                <Section title="Dues by lender" note="Collected and unpaid EMI amount, ₹ Lakhs.">
                  <DuesBars rows={lenders.map((r) => ({ ...r, label: r.key }))} />
                </Section>
              </div>
              <Section title="Largest unpaid days">
                {top3.map((r) => (
                  <Callout key={r.key} title={`${fmtD(r.key)} · ${ML(r.recvAmt)}`} sub={`${P(pct(r))} unpaid · ${N(r.recvCount)} EMIs (count) not fully paid`} />
                ))}
              </Section>
            </div>
            <Section title="Lender comparison" note="Each lender split into fresh and repeat clients, with the QuickMoney total.">
              <LenderTable lenders={lenders} fresh={lF} repeat={lR} total={tot} />
            </Section>
          </>
        );
      }}
    </Loader>
  );
}

export default function OverviewTab() {
  return <CollectionsShell title="Overview">{(f) => <OverviewView f={f} />}</CollectionsShell>;
}
