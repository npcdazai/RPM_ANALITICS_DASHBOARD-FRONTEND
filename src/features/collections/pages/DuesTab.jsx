import { AlertTriangle, HandCoins, IndianRupee, Minus, Plus } from "lucide-react";
import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import CTable from "../components/CTable";
import { DuesBars, PctLines } from "../components/Charts";
import { Callout, Card, Cards, Empty, Section, Seg, Tone, btnSm } from "../components/ui";
import { useCollMany } from "../api";
import { setCollFilters } from "../lib/filters";
import { addDays, downGood, fmtD, fmtDY, fmtM, L, LENDERS, LNAME, minD, ML, N, ok, P, pct, PP, sum } from "../lib/format";
import { collapseLenders, expandIds, toggleId, treeRows } from "../lib/tree";

/*
 * Month-wise and Day-wise tabs (port of buildDues): dues, paid, receivable and
 * the change vs yesterday on the same dues. Month-wise rows expand to lenders
 * and, under each lender, fresh / repeat clients; Excel exports the rows shown.
 */

const K = (arr) => Object.fromEntries((arr || []).map((r) => [r.key, r]));

function Toggle({ open, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} title={open ? "Hide breakdown" : "Show breakdown"}
      className="inline-flex items-center justify-center w-5 h-5 mr-2 rounded-md border border-primary-200 bg-white text-primary-700 hover:bg-primary-50 align-middle">
      {open ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
    </button>
  );
}

function DuesView({ f, isM }) {
  const { from, to, asof: a, lender } = f;
  const y = addDays(a, -1);
  const lenders = LENDERS.filter((l) => lender === "all" || lender === l);
  const spec = (asof, through, ov = {}) => (isM
    ? ["rows", { kind: "month", from, to, asof, exact: 1, through, lender, ...ov }]
    : ["rows", { kind: "day", from, to: minD(through ? minD(to, through) : to, asof), asof, lender, ...ov }]);
  const combos = isM ? lenders.flatMap((l) => [{ l }, { l, c: "fresh" }, { l, c: "repeat" }]) : [];
  const specs = [spec(a), spec(y), spec(a, y)];
  for (const cb of combos) {
    const ov = { lender: cb.l, ...(cb.c ? { client: cb.c } : {}) };
    specs.push(spec(a, undefined, ov), spec(y, undefined, ov), spec(a, y, ov));
  }
  const q = useCollMany(specs);
  return (
    <Loader q={q}>
      {(d) => {
        const [rows, rY, mY] = d;
        if (!rows.length) return <Empty>No EMIs fall due in this range on or before the as-of date.</Empty>;
        const Y = K(rY), MY = K(mY);
        const tot = sum(rows), tY = sum(rY), tMY = sum(mY);
        const lab = (k) => (isM ? fmtM(k) : fmtD(k));
        const tree = combos.map((cb, i) => ({ ...cb, R: K(d[3 + 3 * i]), Ry: K(d[4 + 3 * i]), Rmy: K(d[5 + 3 * i]) }));
        const months = rows.map((r) => r.key);
        const flat = isM ? treeRows(rows, tree, f.openRows) : rows.map((r) => ({ ...r, kind: "day", id: r.key }));
        const data = flat.map((r) => {
          if (r.kind === "lender") {
            return { ...r, rid: r.id, cls: "len2", label: LNAME[r.l],
              labelNode: <span className="pl-6"><Toggle open={r.open} onClick={() => setCollFilters({ openRows: toggleId(f.openRows, r.id) })} />{LNAME[r.l]}</span> };
          }
          if (r.kind === "client") {
            const nm = r.c === "fresh" ? "Fresh clients" : "Repeat clients";
            return { ...r, rid: r.id, cls: "cli2", label: nm, labelNode: <span className="pl-16">↳ {nm}</span> };
          }
          if (r.kind === "month") {
            return { ...r, rid: r.id, cls: "mrow", label: lab(r.key),
              labelNode: <span><Toggle open={r.open} onClick={() => setCollFilters({ openRows: toggleId(f.openRows, r.id) })} />{lab(r.key)}</span> };
          }
          return { ...r, rid: r.id, label: lab(r.key) };
        });
        const yOf = (r) => r.yPair || (r.key === "Total" ? [tY, tMY] : [Y[r.key], MY[r.key]]);
        const vs = (pair, i) => {
          const [p0, q0] = pair;
          if (!p0 || !p0.amt) return null;
          return i === 0 ? pct(p0) : i === 1 ? pct(q0) - pct(p0) : p0.recvAmt - q0.recvAmt;
        };
        const bd = f.breakdown;
        const ch = (v) => (ok(v) ? <Tone tone={downGood(v)}>{PP(v)}</Tone> : "—");
        const cols = [
          { h: "Loans due (count)", g: "c1", v: (r) => r.count, f: N, x: "N" },
          { h: "EMI amount (₹ L)", g: "c1", v: (r) => r.amt, f: L, x: "L" },
          { h: "Fully paid (count)", g: "c2", v: (r) => r.fullPaid, f: N, x: "N" },
          { h: "Collected (₹ L)", g: "c2", v: (r) => r.paidAmt, f: L, x: "L" },
          { h: "% paid", g: "c2", v: (r) => 100 - pct(r), f: P, x: "P" },
          { h: "Partly paid (count)", g: "c2", v: (r) => r.partial, f: N, x: "N", hide: !bd, cls: () => "text-gray-500" },
          { h: "Partial amount (₹ L)", g: "c2", v: (r) => r.partialAmt, f: L, x: "L", hide: !bd, cls: () => "text-gray-500" },
          { h: "Not fully paid (count)", g: "c3", v: (r) => r.recvCount, f: N, x: "N" },
          { h: "Unpaid (₹ L)", g: "c3", v: (r) => r.recvAmt, f: L, x: "L" },
          { h: "% unpaid", g: "c3", v: (r) => pct(r), f: (v) => <b>{P(v)}</b>, x: "P" },
          { h: "% unpaid yesterday", g: "c4", v: (r) => vs(yOf(r), 0), f: (v) => (ok(v) ? P(v) : <span className="text-gray-400">not due yet</span>), x: "P" },
          { h: "Change (%, same dues)", g: "c4", v: (r) => vs(yOf(r), 1), f: ch, x: "P" },
          { h: "Recovered since yesterday (₹ L)", g: "c4", v: (r) => vs(yOf(r), 2), f: L, x: "L" },
        ];
        const groups = [{ g: "c1", t: "1. Total dues" }, { g: "c2", t: "2. Paid" }, { g: "c3", t: "3. Total receivable" }, { g: "c4", t: "vs yesterday" }];
        const nm = isM ? "Month-wise" : "Day-wise";
        const chartRows = (isM ? rows : rows.slice(-31)).map((r) => ({ ...r, label: lab(r.key) }));
        const top3 = [...rows].sort((p0, q0) => q0.recvAmt - p0.recvAmt).slice(0, 3);
        const tools = (
          <>
            {isM && (
              <>
                <button type="button" className={btnSm} title="Every month with its lenders and their fresh / repeat clients"
                  onClick={() => setCollFilters({ openRows: expandIds(months, lenders, true) })}>⊞ Expand all</button>
                <button type="button" className={btnSm} title="Every month with its lenders (clients hidden)"
                  onClick={() => setCollFilters({ openRows: expandIds(months, lenders, false) })}>Expand months</button>
                <button type="button" className={btnSm} title="Hide the fresh / repeat rows, keep the lenders"
                  onClick={() => setCollFilters({ openRows: collapseLenders(f.openRows) })}>Collapse clients</button>
                <button type="button" className={btnSm} title="Months only" onClick={() => setCollFilters({ openRows: [] })}>⊟ Collapse all</button>
              </>
            )}
            <button type="button" className={btnSm} aria-pressed={bd} onClick={() => setCollFilters({ breakdown: !bd })}>
              {bd ? "Hide" : "Show"} payment breakdown
            </button>
          </>
        );
        return (
          <>
            <Cards>
              <Card title="EMI due (₹)" icon={IndianRupee} value={ML(tot.amt)} sub={`${N(tot.count)} EMIs (count) · due ${fmtD(from)} – ${fmtD(minD(to, a))}`} />
              <Card title="Collected (₹)" icon={HandCoins} tone="good" value={ML(tot.paidAmt)} sub={`${P(100 - pct(tot))} of the amount due · ${N(tot.fullPaid)} fully paid (count)`} />
              <Card title="Unpaid (₹)" icon={AlertTriangle} tone="warn" value={ML(tot.recvAmt)} sub={`${N(tot.recvCount)} EMIs (count) not fully paid · ${P(pct(tot))}`} />
            </Cards>
            <Section title={`${nm} dues, collections and receivable`} tools={tools}
              note={`As of ${fmtDY(a)}. ${isM ? "The current month counts only EMIs already due. " : ""}Fully paid counts only EMIs paid in full; collected includes partial payments.`}>
              <CTable id="dues" name={nm} first={isM ? "Due month" : "Due date"} cols={cols} rows={data} total={{ ...tot, label: "Total" }} groups={groups} />
            </Section>
            <Section title="Largest unpaid balances">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {top3.map((r) => <Callout key={r.key} title={`${lab(r.key)} · ${ML(r.recvAmt)}`} sub={`${P(pct(r))} unpaid · ${N(r.recvCount)} EMIs (count) not fully paid`} />)}
              </div>
            </Section>
            <Section
              title={`${f.chart === "amt" ? "Collected vs unpaid" : "% unpaid"} by ${isM ? "month" : "date"}${!isM && rows.length > 31 ? " · latest 31 dates" : ""}`}
              tools={<Seg size="sm" label="Chart" value={f.chart} onChange={(v) => setCollFilters({ chart: v })} options={[["amt", "Amounts"], ["pct", "% unpaid"]]} />}
            >
              {f.chart === "amt" ? <DuesBars rows={chartRows} /> : (
                <PctLines labels={chartRows.map((r) => r.label)} series={[
                  { name: `% unpaid as of ${fmtD(a)}`, color: "#973827", v: chartRows.map((r) => pct(r)) },
                  { name: "as of yesterday (same dues)", color: "#8796a8", v: chartRows.map((r) => (Y[r.key] ? pct(Y[r.key]) : null)), dash: true },
                ]} />
              )}
            </Section>
          </>
        );
      }}
    </Loader>
  );
}

export function MonthWiseTab() {
  return <CollectionsShell title="Month-wise">{(f) => <DuesView f={f} isM />}</CollectionsShell>;
}

export function DayWiseTab() {
  return <CollectionsShell title="Day-wise">{(f) => <DuesView f={f} isM={false} />}</CollectionsShell>;
}
