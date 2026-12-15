import { AlertTriangle, HandCoins, IndianRupee, TrendingDown } from "lucide-react";
import CollectionsShell from "../components/CollectionsShell";
import Loader from "../components/Loader";
import CTable from "../components/CTable";
import { PctLines } from "../components/Charts";
import { box, btnSm, Card, Cards, dateInput, Section, Seg, Tone } from "../components/ui";
import { useCollMany } from "../api";
import { setCollFilters } from "../lib/filters";
import { addMonths, ARW, blank, downGood, fmtD, fmtDY, fmtM, L, me, ML, ms, N, ok, P, pad, pct, PP, sum } from "../lib/format";

/*
 * Same day comparison (port of buildMomDays / buildMomMonths):
 *  - Day on day: each day of the as-of month next to the same day of a compared
 *    month (default the previous one; "Compare against" picks any earlier month);
 *  - Month on month: one row per month from the chosen month, each measured on
 *    the as-of day of its month. The due date range is not used here.
 */

const ch = (v) => (ok(v) ? <Tone tone={downGood(v)}>{PP(v)}</Tone> : "—");

function MonthPicker({ label, value, max, onChange, title }) {
  return (
    <label className={box} title={title}>
      <span className="text-xs text-gray-500 font-medium">{label}</span>
      <input type="month" value={value} max={max} onChange={(e) => onChange(e.target.value || null)} className={dateInput} />
    </label>
  );
}

function Switch({ f }) {
  return <Seg size="sm" label="View" value={f.momview === "month" ? "month" : "day"} onChange={(v) => setCollFilters({ momview: v })}
    options={[["day", "Day on day"], ["month", "Month on month"]]} />;
}

function DayOnDay({ f }) {
  const { asof: a, lender } = f;
  const m1 = ms(a), day = +a.slice(8, 10), defPm = addMonths(a, -1);
  const pm = f.mommonth && `${f.mommonth}-01` < m1 ? `${f.mommonth}-01` : defPm;
  const pmEnd = +me(pm).slice(8, 10);
  const pmAsof = pm.slice(0, 8) + pad(Math.min(day, pmEnd));
  const q = useCollMany([
    ["rows", { kind: "day", from: m1, to: a, asof: a, lender }],
    ["rows", { kind: "day", from: pm, to: pmAsof, asof: pmAsof, lender }],
  ]);
  return (
    <Loader q={q}>
      {([cur, prev]) => {
        const C = Object.fromEntries(cur.map((r) => [r.key, r])), Pv = Object.fromEntries(prev.map((r) => [r.key, r]));
        const rows = [];
        for (let d = 1; d <= day; d++) {
          const kc = m1.slice(0, 8) + pad(d), kp = d <= pmEnd ? pm.slice(0, 8) + pad(d) : null;
          rows.push({ rid: kc, label: `Day ${d} · ${fmtD(kc)} vs ${kp ? fmtD(kp) : "—"}`, c: C[kc] || blank(kc), p: kp ? Pv[kp] || blank(kp) : null });
        }
        const tc = sum(cur), tp = sum(prev);
        const total = { label: `Month to date · days 1–${day}`, c: tc, p: tp };
        const g = (side, fn) => (r) => (r[side] ? fn(r[side]) : null);
        const dpp = (r) => (r.p && r.p.amt && r.c.amt ? pct(r.c) - pct(r.p) : null);
        const cols = [
          { h: "EMIs due (count)", g: "c1", v: g("c", (x) => x.count), f: N, x: "N", xh: "This month EMIs due (count)" },
          { h: "EMI amount (₹ L)", g: "c1", v: g("c", (x) => x.amt), f: L, x: "L", xh: "This month EMI amount (₹ L)" },
          { h: "Collected (₹ L)", g: "c1", v: g("c", (x) => x.paidAmt), f: L, x: "L", xh: "This month collected (₹ L)" },
          { h: "Unpaid (₹ L)", g: "c1", v: g("c", (x) => x.recvAmt), f: L, x: "L", xh: "This month unpaid (₹ L)" },
          { h: "% unpaid", g: "c1", v: g("c", (x) => pct(x)), f: (v) => <b>{P(v)}</b>, x: "P", xh: "This month % unpaid" },
          { h: "EMIs due (count)", g: "c2", v: g("p", (x) => x.count), f: N, x: "N", xh: "Last month EMIs due (count)" },
          { h: "EMI amount (₹ L)", g: "c2", v: g("p", (x) => x.amt), f: L, x: "L", xh: "Last month EMI amount (₹ L)" },
          { h: "Collected (₹ L)", g: "c2", v: g("p", (x) => x.paidAmt), f: L, x: "L", xh: "Last month collected (₹ L)" },
          { h: "Unpaid (₹ L)", g: "c2", v: g("p", (x) => x.recvAmt), f: L, x: "L", xh: "Last month unpaid (₹ L)" },
          { h: "% unpaid", g: "c2", v: g("p", (x) => pct(x)), f: (v) => <b>{P(v)}</b>, x: "P", xh: "Last month % unpaid" },
          { h: "EMIs due (count)", g: "c4", v: (r) => (r.p ? r.c.count - r.p.count : null), f: (v) => ARW(v, N), x: "N", xh: "Change EMIs due (count)" },
          { h: "EMI amount (₹ L)", g: "c4", v: (r) => (r.p ? r.c.amt - r.p.amt : null), f: (v) => ARW(v, L), x: "L", xh: "Change EMI amount (₹ L)" },
          { h: "% unpaid (%)", g: "c4", v: dpp, f: ch, x: "P", xh: "Change % unpaid (%)" },
        ];
        const groups = [
          { g: "c1", t: `This month · ${fmtM(a)} · as of ${fmtD(a)}` },
          { g: "c2", t: `Compared month · ${fmtM(pm)} · as of ${fmtD(pmAsof)}` },
          { g: "c4", t: `Change (${fmtM(a)} − ${fmtM(pm)})` },
        ];
        const d = pct(tc) - pct(tp);
        return (
          <>
            <Cards>
              <Card title={`EMI due, days 1–${day} (₹)`} icon={IndianRupee} value={ML(tc.amt)} sub={`${N(tc.count)} EMIs (count) · ${fmtM(pm)} ${ML(tp.amt)} (${N(tp.count)})`} />
              <Card title="Collected (₹)" icon={HandCoins} tone="good" value={ML(tc.paidAmt)} sub={`${P(100 - pct(tc))} of due · ${fmtM(pm)} ${ML(tp.paidAmt)} (${P(100 - pct(tp))})`} />
              <Card title="Unpaid (₹)" icon={AlertTriangle} tone="warn" value={ML(tc.recvAmt)} sub={`${P(pct(tc))} unpaid · ${fmtM(pm)} ${ML(tp.recvAmt)} (${P(pct(tp))})`} />
              <Card title={`% unpaid vs ${fmtM(pm)} (%)`} icon={TrendingDown} tone={ok(d) && d > 0 ? "bad" : "good"} value={ch(d)}
                sub={ok(d) ? `${d <= 0 ? "better" : "worse"} than the same day of ${fmtM(pm)}` : ""} />
            </Cards>
            <Section title={`Same day comparison · ${fmtM(a)} vs ${fmtM(pm)}`}
              tools={(
                <>
                  <Switch f={f} />
                  <MonthPicker label="Compare against" value={pm.slice(0, 7)} max={defPm.slice(0, 7)} title={`Any month before ${fmtM(a)}`}
                    onChange={(v) => setCollFilters({ mommonth: v })} />
                  {pm !== defPm && <button type="button" className={btnSm} onClick={() => setCollFilters({ mommonth: null })}>Last month</button>}
                </>
              )}
              note={`Each day of ${fmtM(a)} up to the as-of date (${fmtDY(a)}), next to the same day of ${fmtM(pm)}${pm === defPm ? " (last month)" : ""}. Each side is measured at the same point in its month: ${fmtM(a)} as of ${fmtD(a)}, ${fmtM(pm)} as of ${fmtD(pmAsof)}. Change the As of date to move the day. The lender filter applies; the due date range is not used on this tab.`}>
              <CTable id="mom" name={`Same day vs ${fmtM(pm)}`} first="Day of month" cols={cols} rows={rows} total={total} groups={groups} />
            </Section>
            <Section title="% unpaid by day of month">
              <PctLines labels={rows.map((r) => r.label.split(" · ")[0])} series={[
                { name: `${fmtM(a)} (as of ${fmtD(a)})`, color: "#973827", v: rows.map((r) => (r.c.amt ? pct(r.c) : null)) },
                { name: `${fmtM(pm)} (as of ${fmtD(pmAsof)})`, color: "#355e8a", v: rows.map((r) => (r.p && r.p.amt ? pct(r.p) : null)), dash: true },
              ]} />
            </Section>
          </>
        );
      }}
    </Loader>
  );
}

function MonthOnMonth({ f }) {
  const { asof: a, lender } = f;
  const m1 = ms(a), day = +a.slice(8, 10), defPm = addMonths(a, -1);
  const start = f.mommonth && `${f.mommonth}-01` < m1 ? `${f.mommonth}-01` : defPm;
  const months = [];
  for (let m = start; m <= m1; m = addMonths(m, 1)) months.push(m);
  const dNs = months.map((m) => m.slice(0, 8) + pad(Math.min(day, +me(m).slice(8, 10))));
  const q = useCollMany(months.flatMap((m, i) => [
    ["rows", { kind: "day", from: m, to: dNs[i], asof: dNs[i], lender }],
    ["rows", { kind: "day", from: m, to: dNs[i], asof: a, lender }],
  ]));
  return (
    <Loader q={q}>
      {(d) => {
        const res = months.map((m, i) => ({ m, dN: dNs[i], atN: sum(d[2 * i]), now: sum(d[2 * i + 1]) }));
        const rows = res.map((r, i) => ({ ...r, rid: r.m, label: `${fmtM(r.m)} · days 1–${+r.dN.slice(8, 10)}`, prev: i ? res[i - 1] : null }));
        const cols = [
          { h: "Measured on", g: "c1", v: (r) => fmtD(r.dN), x: "S" },
          { h: "EMIs due (count)", g: "c1", v: (r) => r.atN.count, f: N, x: "N" },
          { h: "EMI amount (₹ L)", g: "c1", v: (r) => r.atN.amt, f: L, x: "L" },
          { h: "Collected (₹ L)", g: "c1", v: (r) => r.atN.paidAmt, f: L, x: "L" },
          { h: "Unpaid (₹ L)", g: "c1", v: (r) => r.atN.recvAmt, f: L, x: "L" },
          { h: "% unpaid", g: "c1", v: (r) => pct(r.atN), f: (v) => <b>{P(v)}</b>, x: "P" },
          { h: "vs previous month (%)", g: "c4", v: (r) => (r.prev && r.prev.atN.amt ? pct(r.atN) - pct(r.prev.atN) : null), f: ch, x: "P", xh: "% unpaid vs previous month (%)" },
          { h: "Unpaid amount vs previous month (₹ L)", g: "c4", v: (r) => (r.prev ? r.atN.recvAmt - r.prev.atN.recvAmt : null),
            f: (v) => (ok(v) ? <Tone tone={downGood(v, 0.005)}>{ARW(v, L)}</Tone> : "—"), x: "L" },
          { h: "% unpaid today", g: "c2", v: (r) => pct(r.now), f: P, x: "P", xh: `% unpaid as of ${a} (same dues)` },
          { h: "Recovered since then (₹ L)", g: "c2", v: (r) => r.atN.recvAmt - r.now.recvAmt, f: L, x: "L", xh: `Recovered from that day to ${a} (₹ L)` },
        ];
        const groups = [{ g: "c1", t: `At the same point: day ${day} of each month` }, { g: "c4", t: "Change vs previous month" }, { g: "c2", t: `Same dues as of ${fmtD(a)}` }];
        const last = rows[rows.length - 1], prev = rows.length > 1 ? rows[rows.length - 2] : null;
        const dd = prev && prev.atN.amt ? pct(last.atN) - pct(prev.atN) : null;
        return (
          <>
            <Cards>
              <Card title={`% unpaid · ${fmtM(m1)} at day ${day}`} icon={AlertTriangle} tone="warn" value={P(pct(last.atN))} sub={`${ML(last.atN.recvAmt)} unpaid of ${ML(last.atN.amt)}`} />
              {prev && <Card title={`% unpaid · ${fmtM(prev.m)} at day ${+prev.dN.slice(8, 10)}`} icon={IndianRupee} value={P(pct(prev.atN))} sub={`${ML(prev.atN.recvAmt)} unpaid of ${ML(prev.atN.amt)}`} />}
              {prev && <Card title="Month on month (%)" icon={TrendingDown} tone={ok(dd) && dd > 0 ? "bad" : "good"} value={ch(dd)}
                sub={ok(dd) ? `${fmtM(m1)} is ${dd <= 0 ? "better" : "worse"} than ${fmtM(prev.m)} at the same point` : ""} />}
            </Cards>
            <Section title="Month on month · at the same day of each month"
              tools={(
                <>
                  <Switch f={f} />
                  <MonthPicker label="From month" value={start.slice(0, 7)} max={defPm.slice(0, 7)} onChange={(v) => setCollFilters({ mommonth: v })} />
                </>
              )}
              note={`One row per month from ${fmtM(start)} to ${fmtM(m1)}. Each month covers the EMIs due on days 1–${day} of that month and is measured on day ${day} of that month (the as-of day, ${fmtDY(a)}; shorter months use their last day), so every month is compared at the same point. "vs previous month" is the change from the row above. "% unpaid today" shows where those same dues stand now. Pick an earlier From month to add more months; change the As of date to move the day.`}>
              <CTable id="mommonths" name="Month on month" first="Month" cols={cols} rows={rows} groups={groups} />
            </Section>
            <Section title={`% unpaid at day ${day} of each month`}>
              <PctLines labels={rows.map((r) => fmtM(r.m))} series={[
                { name: `at day ${day} of each month`, color: "#973827", v: rows.map((r) => pct(r.atN)) },
                { name: `same dues as of ${fmtD(a)}`, color: "#355e8a", v: rows.map((r) => pct(r.now)), dash: true },
              ]} />
            </Section>
          </>
        );
      }}
    </Loader>
  );
}

export default function SameDayTab() {
  return (
    <CollectionsShell title="Same day comparison">
      {(f) => (f.momview === "month" ? <MonthOnMonth f={f} /> : <DayOnDay f={f} />)}
    </CollectionsShell>
  );
}
