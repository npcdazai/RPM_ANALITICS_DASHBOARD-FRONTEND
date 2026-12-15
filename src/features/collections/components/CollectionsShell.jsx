import { useEffect, useMemo, useState } from "react";
import { Calendar, Download, RefreshCw, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import { notifyError } from "@/lib/notify";
import { useCollMeta, useCollRefresh } from "../api";
import { resetCollFilters, setCollFilters, useCollFilters, validate } from "../lib/filters";
import { LNAME } from "../lib/format";
import { downloadTables } from "../lib/xlsx";
import { box, btnGhost, btnPrimary, dateInput, Seg } from "./ui";
import { ExportCtx } from "./exportCtx";
import Definitions from "./Definitions";

/*
 * Frame of every Collections MIS tab: title + live-data badge, "Refresh now"
 * (re-pulls the loan book; frozen for 5 minutes after a click, also across
 * reloads), "Download tab · Excel" (every table of the tab in one workbook),
 * the shared filter bar (lender, due date range, as of, reset) and the metric
 * definitions. `children(filters)` renders the tab.
 */

const FREEZE_MS = 5 * 60 * 1000;
const FREEZE_KEY = "qm_collections_mis_refresh_until";
const hhmm = (t) => new Date(t).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
const readFreeze = () => { try { return +localStorage.getItem(FREEZE_KEY) || 0; } catch { return 0; } };

function RefreshButton() {
  const refresh = useCollRefresh();
  const [until, setUntil] = useState(readFreeze);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= now) return undefined;
    const t = setTimeout(() => setNow(Date.now()), Math.min(until - now + 50, 60_000));
    return () => clearTimeout(t);
  }, [until, now]);
  const frozen = until > now;
  const click = async () => {
    if (busy || frozen) return;
    const u = Date.now() + FREEZE_MS;
    try { localStorage.setItem(FREEZE_KEY, String(u)); } catch { /* storage blocked */ }
    setUntil(u); setNow(Date.now()); setBusy(true);
    try {
      const r = await refresh();
      toast.success(r?.refreshed === false ? "Data was refreshed less than a minute ago" : `Refreshed · data as of ${r?.built_at || "now"}`);
    } catch (e) {
      notifyError(e, "Could not refresh the data.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={click} disabled={busy || frozen} className={btnGhost}
      title={frozen ? `Refresh is available again at ${hhmm(until)} IST` : "Pull fresh loan and repayment data now (a few seconds). Can be used once every 5 minutes."}>
      <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
      {busy ? "Refreshing…" : frozen ? `Refreshed · again at ${hhmm(until)}` : "Refresh now"}
    </button>
  );
}

function DateBox({ label, value, max, min, onChange }) {
  return (
    <label className={box}>
      <Calendar className="w-4 h-4 text-gray-400" />
      <span className="text-xs text-gray-500 font-medium">{label}</span>
      <input type="date" value={value} max={max || undefined} min={min || undefined}
        onChange={(e) => onChange(e.target.value || null)} className={dateInput} />
    </label>
  );
}

export function FilterRow({ f }) {
  return (
    <div className="sticky top-0 z-20 -mx-1 px-1 py-3 bg-primary-50/95 backdrop-blur border-b border-primary-100">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Lender</div>
          <Seg label="Lender" value={f.lender} onChange={(v) => setCollFilters({ lender: v })}
            options={[["all", "All"], ["ruloans", "Ruloans"], ["fintree", "Fintree"]]} />
        </div>
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Due date range</div>
          <div className="flex flex-wrap items-center gap-2">
            <DateBox label="From" value={f.from} max={f.to} onChange={(v) => setCollFilters({ from: v })} />
            <span className="text-xs text-gray-400">to</span>
            <DateBox label="To" value={f.to} min={f.from} onChange={(v) => setCollFilters({ to: v })} />
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider" title="The date the page treats as today">As of</div>
          <DateBox label="As of" value={f.asof} max={f.today} onChange={(v) => setCollFilters({ asof: v && v <= f.today ? v : null })} />
        </div>
        <button type="button" onClick={resetCollFilters} className={`${btnGhost} ml-auto`} title="Back to the default selection">
          <RotateCcw className="w-3.5 h-3.5" /> Reset all
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-gray-400">
        EMIs falling due {f.from} – {f.to} · positions as of {f.asof} · QuickMoney · {LNAME[f.lender]} · amounts in ₹ Lakhs (2 decimals)
      </p>
    </div>
  );
}

export default function CollectionsShell({ title, children }) {
  const f = useCollFilters();
  const meta = useCollMeta();
  const err = validate(f);
  const m = meta.data;
  const [tables] = useState(() => new Map());
  const xmeta = useMemo(() => [
    ["Entity", "QuickMoney"], ["Lender", LNAME[f.lender]], ["As of", f.asof], ["Due range", `${f.from} to ${f.to}`],
    ["Amounts", "₹ Lakhs, 2 decimals"], ["Data", `QuickMoney loan data, refreshed ${m?.built_at || "?"} IST`],
  ], [f.lender, f.asof, f.from, f.to, m?.built_at]);
  const ctx = useMemo(() => ({ tables, meta: xmeta, tag: `_${f.lender}_${f.asof}` }), [tables, xmeta, f.lender, f.asof]);
  const downloadTab = () => {
    const specs = [...tables.values()];
    if (!specs.length) return toast.error("Nothing to download on this tab yet");
    downloadTables(`Collections_${title.replace(/[^A-Za-z0-9]+/g, "_")}_${f.lender}_${f.asof}.xlsx`, specs, xmeta);
  };

  return (
    <ExportCtx.Provider value={ctx}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Collections MIS · {title}</h1>
            <p className="text-sm text-gray-500 mt-1">EMI dues, collections, overdue and lender settlement for QuickMoney, computed as of any date.</p>
            <span className={`inline-flex mt-2 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${m?.built_at ? "bg-emerald-50 text-emerald-700" : meta.isError ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
              {m?.built_at
                ? `LIVE · loan data as of ${m.built_at} IST · refreshes every ${m.refresh_minutes} min`
                : meta.isError ? "Data not available" : "Loading live data…"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RefreshButton />
            <button type="button" onClick={downloadTab} className={btnPrimary} disabled={Boolean(err)}>
              <Download className="w-3.5 h-3.5" /> Download tab · Excel
            </button>
          </div>
        </div>
        <FilterRow f={f} />
        {err ? (
          <p role="status" className="card px-5 py-3 text-sm font-semibold text-red-700 bg-red-50">{err}</p>
        ) : children(f)}
        <Definitions />
      </div>
    </ExportCtx.Provider>
  );
}
