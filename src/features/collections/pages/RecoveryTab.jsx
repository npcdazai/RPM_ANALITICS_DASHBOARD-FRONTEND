import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import CTable from "../components/CTable";
import { Empty, Section, Seg } from "../components/ui";
import { useCollMany } from "../api";
import { setCollFilters } from "../lib/filters";
import { band, fmtD, fmtM, ok, P } from "../lib/format";

/*
 * Recovery progress (port of buildProgress): % unpaid amount of each due month
 * / date at successive month-ends / dates (calendar) or ages (M+0…, D+0…),
 * coloured <5 % dark green, 5–10 light green, 10–15 yellow, ≥15 red.
 */

const BAND_CLS = {
  g1: "bg-emerald-700 text-white font-bold",
  g2: "bg-emerald-200 text-emerald-950 font-semibold",
  g3: "bg-yellow-300 text-yellow-950 font-semibold",
  g4: "bg-red-300 text-red-950 font-bold",
  na: "text-gray-300 bg-gray-50/60",
};

const LEGEND = [["bg-emerald-700", "below 5%"], ["bg-emerald-200", "5% to under 10%"], ["bg-yellow-300", "10% to under 15%"], ["bg-red-300", "15% and above"]];

function RecoveryView({ f }) {
  const isM = f.pmode === "month", age = f.palign === "age", a = f.asof;
  const q = useCollMany([["progress", { mode: isM ? "month" : "day", from: f.from, to: f.to, asof: a, align: age ? "age" : "calendar", lender: f.lender, exact: 1 }]]);
  const tools = (
    <>
      <Seg size="sm" label="Grain" value={f.pmode} onChange={(v) => setCollFilters({ pmode: v })} options={[["month", "Month × month"], ["day", "Day × day"]]} />
      <Seg size="sm" label="Align" value={f.palign} onChange={(v) => setCollFilters({ palign: v })} options={[["calendar", "Calendar"], ["age", "Cohort age"]]} />
    </>
  );
  const note = age
    ? (isM ? `Each row is lined up by age: M+0 = position at the end of its due month, M+1 = the next month-end, and so on (the current month is as of ${fmtD(a)}). Read down a column to see whether recovery at the same age is improving month on month.`
      : "Each row is lined up by age: D+0 = end of its due date, D+1 = the next day, and so on. Read down a column to compare dates at the same age.")
    : (isM ? `Row = month the EMIs fell due. Column = position at that month-end (the current month is as of ${fmtD(a)}). Read across a row to watch one month being recovered.`
      : "Row = due date. Column = position at the end of that date. Every later collection shows as a drop along the row.");
  return (
    <Section title="Recovery progress · % unpaid amount" tools={tools} note={note}>
      <Loader q={q}>
        {([res]) => {
          const keys = res.keys || [];
          if (!keys.length) return <Empty>Pick a range that ends on or before the as-of date.</Empty>;
          const lab = (k) => (isM ? fmtM(k) : fmtD(k));
          const heads = keys.map((k, j) => (age ? `${isM ? "M+" : "D+"}${j}` : lab(k)));
          const rows = keys.map((k, i) => ({ rid: k, label: lab(k), cells: res.cells[i] }));
          const cols = heads.map((h, j) => ({ h, v: (r) => r.cells[j], f: (v) => (ok(v) ? P(v) : "·"), cls: (v) => BAND_CLS[band(v)], x: "P" }));
          const first = isM ? (age ? "Due month · age →" : "Due month ↓ · as of →") : (age ? "Due date · age →" : "Due date ↓ · as of →");
          return (
            <>
              <CTable id="prog" name={`Recovery ${isM ? "month x month" : "day x day"}${age ? " (age)" : ""}`} first={first} cols={cols} rows={rows} />
              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                {LEGEND.map(([c, t]) => <span key={t} className="inline-flex items-center gap-1.5"><i className={`inline-block w-5 h-3.5 rounded ${c} border border-gray-300`} />{t}</span>)}
                <span>· blank = not reached yet</span>
              </div>
            </>
          );
        }}
      </Loader>
    </Section>
  );
}

export default function RecoveryTab() {
  return <CollectionsShell title="Recovery progress">{(f) => <RecoveryView f={f} />}</CollectionsShell>;
}
