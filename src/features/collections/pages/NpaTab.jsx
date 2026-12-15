import { useContext, useState } from "react";
import { AlertOctagon, CalendarRange, HandCoins, Landmark, Scale } from "lucide-react";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { getErrorMessage } from "@/lib/apiClient";
import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import { XL } from "../lib/table";
import { box, Card, Cards, dateInput, ExcelButton, Section } from "../components/ui";
import { ExportCtx, useRegisterExport } from "../components/exportCtx";
import { useCollMany, useLedgerAdd } from "../api";
import { setCollFilters } from "../lib/filters";
import { addMonths, fmtM, L, LNAME, ML } from "../lib/format";
import { downloadTables } from "../lib/xlsx";
import { EDIT_PERMISSION, paidBefore } from "../lib/ledger";

/*
 * NPA & FLDG settlement (port of buildNpa, QuickMoney only). NPA = 75+ DPD;
 * payable = EMI − collected; settlement cycle 6th → 5th; no FLDG cap.
 * "NPA already paid" is typed in by the collections team (needs
 * dash.collections_mis.edit) and kept with an edit history on the server.
 */

function NpaView({ f }) {
  const { user } = useAuth();
  const canEdit = hasPermission(user, EDIT_PERMISSION);
  const ctx = useContext(ExportCtx);
  const add = useLedgerAdd();
  const [msg, setMsg] = useState("");
  const m = `${f.npa || f.asof.slice(0, 7)}-01`, month = m.slice(0, 7);
  const q = useCollMany([["npa", { month: m, asof: f.asof, lender: f.lender }], ["ledger", undefined]]);
  return (
    <Loader q={q}>
      {([D, ledger]) => <NpaBody {...{ D, ledger, f, m, month, canEdit, ctx, add, msg, setMsg }} />}
    </Loader>
  );
}

function NpaBody({ D, ledger, f, m, month, canEdit, ctx, add, msg, setMsg }) {
  const ls = ["ruloans", "fintree"].filter((l) => D[l]);
  const nx = addMonths(m, 1), nx2 = addMonths(m, 2);
  const cols = [...ls, "overall"];
  const paidB = (l) => paidBefore(ledger, month, l);
  const v = (l, fn) => (l === "overall" ? ls.reduce((s, x) => s + (fn(x) || 0), 0) : fn(l));
  const R = [
    { t: `NPA amount already paid (before ${fmtM(m)})`, pay: paidB, input: true },
    { t: `NPA amount paid to lender in ${fmtM(m)}`, pay: (l) => D[l].paidThisMonth },
    { t: "Total NPA paid to lender till date", pay: (l) => paidB(l) + D[l].paidThisMonth, key: true },
    { t: `NPA recovery in ${fmtM(m)}`, pay: (l) => D[l].recovery },
    { t: `Payable till 5th ${fmtM(nx)}`, emi: (l) => D[l].p1.emi, coll: (l) => D[l].p1.coll, pay: (l) => D[l].p1.emi - D[l].p1.coll },
    { t: `Payable from 6th ${fmtM(nx)} to 5th ${fmtM(nx2)}`, emi: (l) => D[l].p2.emi, coll: (l) => D[l].p2.coll, pay: (l) => D[l].p2.emi - D[l].p2.coll },
    { t: `Overall payable till 5th ${fmtM(nx2)}`, emi: (l) => D[l].p1.emi + D[l].p2.emi, coll: (l) => D[l].p1.coll + D[l].p2.coll,
      pay: (l) => D[l].p1.emi - D[l].p1.coll + D[l].p2.emi - D[l].p2.coll, key: true },
  ];
  const name = (l) => (l === "overall" ? "Overall" : LNAME[l]);
  const spec = ls.length ? {
    name: `NPA FLDG ${fmtM(m)}`,
    head: ["₹ Lakhs", ...cols.flatMap((l) => [`${name(l)} EMI`, `${name(l)} Collected`, `${name(l)} Payable`])],
    rows: R.map((r) => [r.t, ...cols.flatMap((l) => [XL.L(r.emi ? v(l, r.emi) : null), XL.L(r.coll ? v(l, r.coll) : null), XL.L(v(l, r.pay))])]),
    kinds: R.map((r) => (r.key ? "key" : "")), xkinds: ["S", ...cols.flatMap(() => ["L", "L", "L"])],
    groups: cols.map((l) => ({ t: name(l), g: l === "overall" ? "c4" : "c1", span: 3 })),
  } : null;
  useRegisterExport("npa", spec);
  if (!ls.length) return <div className="card px-5 py-10 text-center text-sm text-gray-400">No loans for this lender.</div>;

  const save = async (l, raw, prev) => {
    const val = Math.max(0, Math.round((+raw || 0) * 1e5));
    if (val === Math.round(prev)) return;
    try {
      await add({ month, lender: l, val });
      setMsg(`Saved ${ML(val)} for ${LNAME[l]} (${fmtM(m)}).`);
    } catch (e) {
      setMsg(`Could not save: ${getErrorMessage(e)}`);
    }
  };
  const tv = (fn) => v("overall", fn);
  const hist = (ledger || []).filter((x) => String(x.month).slice(0, 7) === month && (f.lender === "all" || x.lender === f.lender)).reverse();
  const th = "px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-primary-700 whitespace-normal leading-tight";
  const grpBg = (l) => (l === "overall" ? "bg-violet-50" : "bg-primary-100/70");

  return (
    <>
      <Cards>
        <Card title={`Payable till 5th ${fmtM(nx)} (₹)`} icon={AlertOctagon} tone="bad" value={ML(tv(R[4].pay))} sub="current cycle · EMI − collected" />
        <Card title={`Payable 6th ${fmtM(nx)} – 5th ${fmtM(nx2)} (₹)`} icon={CalendarRange} value={ML(tv(R[5].pay))} sub="next cycle" />
        <Card title="Overall payable (₹)" icon={Scale} tone="warn" value={ML(tv(R[6].pay))} sub={`till 5th ${fmtM(nx2)}`} />
        <Card title="NPA paid to lender till date (₹)" icon={Landmark} value={ML(tv(R[2].pay))} sub={`already paid + paid in ${fmtM(m)}`} />
        <Card title={`NPA recovered in ${fmtM(m)} (₹)`} icon={HandCoins} tone="good" value={ML(tv(R[3].pay))} sub="collected on loans already NPA" />
      </Cards>
      <Section title={`NPA & FLDG settlement · ${fmtM(m)}`}
        tools={(
          <label className={box}>
            <span className="text-xs text-gray-500 font-medium">Settlement month</span>
            <input type="month" value={month} onChange={(e) => setCollFilters({ npa: e.target.value || null })} className={dateInput} />
          </label>
        )}
        note={`NPA = EMI unpaid 75+ days past due · Payable = EMI amount − collected · settlement cycle 6th → 5th · no FLDG cap. ${canEdit ? "Type the NPA already paid in the yellow cells (₹ Lakhs); it is saved with an edit history." : "Entering \"NPA already paid\" needs the Collections MIS edit permission."}`}>
        <div className="flex justify-end">
          <ExcelButton onClick={() => downloadTables(`Collections_NPA_FLDG_${month}${ctx?.tag || ""}.xlsx`, [spec], ctx?.meta || [])} />
        </div>
        <div className="overflow-auto rounded-xl border border-gray-100 scrollbar-thin">
          <table className="w-full text-sm border-separate border-spacing-0 [&_td]:border-b [&_td]:border-gray-100">
            <thead>
              <tr>
                <th rowSpan={2} scope="col" className={`${th} sticky left-0 z-[2] bg-primary-50 text-left`}>₹ Lakhs</th>
                {cols.map((l) => <th key={l} colSpan={3} scope="colgroup" className={`${th} text-center border-l-2 border-primary-200 ${grpBg(l)}`}>{name(l)}</th>)}
              </tr>
              <tr>
                {cols.map((l) => ["EMI amount (₹ L)", "Collected (₹ L)", "Payable (₹ L)"].map((h, i) => (
                  <th key={`${l}${h}`} scope="col" className={`${th} text-right ${grpBg(l)} ${i ? "" : "border-l-2 border-primary-200"}`}>{h}</th>
                )))}
              </tr>
            </thead>
            <tbody>
              {R.map((r) => (
                <tr key={r.t} className={r.key ? "font-bold" : ""}>
                  <th scope="row" className="sticky left-0 z-[1] bg-white px-3 py-2 text-left text-gray-800 min-w-[190px] max-w-[230px] whitespace-normal leading-snug">{r.t}</th>
                  {cols.map((l) => {
                    const e = r.emi ? v(l, r.emi) : null, c = r.coll ? v(l, r.coll) : null, p = v(l, r.pay);
                    const editable = r.input && l !== "overall" && canEdit;
                    return [
                      <td key={`${l}e`} className="px-3 py-2 text-right tabular-nums border-l-2 border-primary-200">{e == null ? "" : L(e)}</td>,
                      <td key={`${l}c`} className="px-3 py-2 text-right tabular-nums">{c == null ? "" : L(c)}</td>,
                      <td key={`${l}p`} className="px-3 py-2 text-right tabular-nums">
                        {editable ? (
                          <input key={`${month}-${p}`} type="number" step="0.01" min="0" inputMode="decimal" defaultValue={(p / 1e5).toFixed(2)}
                            aria-label={`NPA already paid, ${name(l)}, ₹ Lakhs`}
                            onBlur={(ev) => save(l, ev.target.value, p)}
                            onKeyDown={(ev) => { if (ev.key === "Enter") ev.currentTarget.blur(); }}
                            className="w-24 text-right px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 font-semibold text-gray-800 outline-none focus:border-primary-500" />
                        ) : L(p)}
                      </td>,
                    ];
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {msg && <p role="status" className="text-xs text-gray-600">{msg}</p>}
        <details className="pt-1">
          <summary className="cursor-pointer text-sm font-semibold text-gray-700">Edit history of &quot;NPA already paid&quot; ({hist.length})</summary>
          {hist.length ? (
            <div className="mt-2 overflow-auto max-h-80 rounded-xl border border-gray-100">
              <table className="w-full text-sm">
                <thead className="bg-primary-50 text-[11px] uppercase text-primary-700">
                  <tr>{["Saved at (IST)", "Lender", "Previous (₹ L)", "New (₹ L)", "By"].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {hist.map((x, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">{new Date(x.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</td>
                      <td className="px-3 py-2">{LNAME[x.lender] || x.lender}</td>
                      <td className="px-3 py-2 tabular-nums">{L(x.prev)}</td>
                      <td className="px-3 py-2 tabular-nums">{L(x.val)}</td>
                      <td className="px-3 py-2">{x.user || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="mt-2 text-xs text-gray-400">No entries yet for these filters.</p>}
          <p className="mt-2 text-xs text-gray-400">Saved on the server with time and login; the latest entry per lender and month is used.</p>
        </details>
      </Section>
    </>
  );
}

export default function NpaTab() {
  return <CollectionsShell title="NPA & FLDG settlement">{(f) => <NpaView f={f} />}</CollectionsShell>;
}
