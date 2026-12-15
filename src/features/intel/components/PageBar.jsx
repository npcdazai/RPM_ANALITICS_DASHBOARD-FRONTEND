import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ChevronRight, Download, Save, Search, Trash2, Upload } from "lucide-react";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import {
  addExpense,
  clearTargets,
  deleteExpense,
  downloadAllocTemplate,
  downloadTargetTemplate,
  downloadUnmappedCases,
  saveCollectionTarget,
  saveDefaultNpaDays,
  saveLimits,
  saveStandards,
  saveTargetInputs,
  uploadAllocFile,
  uploadTargetFile,
} from "../api";
import { buildFyQuarters } from "../lib/quarters";
import { buildSegments, CUSTOMER_TYPES, segmentGrid, segmentTotals } from "../lib/segments";
import { notifyError } from "@/lib/notify";

/*
 * Page-specific controls — port of the portal's pageBar + bindOps
 * (intel.html:223-379). Labels and defaults follow the portal; values go to
 * the URL through `filters.setPageParam`, writes go through the API helpers
 * and refresh the page (and meta / rules where the rules changed).
 */

// ── small building blocks (same look as FilterBar) ───────────────────────────

const box = "flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm";
const input = "text-sm font-semibold text-gray-700 border-none outline-none bg-transparent";
const btn = "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50";
const btnPrimary = `${btn} bg-primary-600 text-white hover:bg-primary-700`;
const btnGhost = `${btn} bg-gray-100 text-gray-600 hover:bg-gray-200`;

function Label({ children }) {
  return <span className="text-xs text-gray-500 font-medium whitespace-nowrap">{children}</span>;
}

function Seg({ value, options, onChange }) {
  return (
    <div className="inline-flex rounded-xl bg-gray-100 p-1 shadow-sm">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            value === v ? "bg-primary-600 text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Group({ children }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
/** "2026-11" → "November 2026" */
const monthLabel = (m) => {
  const [y, mm] = String(m).split("-").map(Number);
  return y && mm ? new Date(y, mm - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" }) : m;
};
const todayStr = () => {
  const d = new Date();
  return `${thisMonth()}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Run a write: toast on success / error, refresh the page (and rules / meta). */
function useWrite(pageKey) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = async (fn, ok, { rules = false } = {}) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(typeof ok === "function" ? ok(res) : ok);
      await qc.invalidateQueries({ queryKey: [`/intel/${pageKey}`] });
      if (rules) {
        await qc.invalidateQueries({ queryKey: ["/intel/rules"] });
        await qc.invalidateQueries({ queryKey: ["/intel/meta"] });
      }
      return res;
    } catch (err) {
      notifyError(err);
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}

function FileUpload({ label, accept = ".csv,.xlsx", onUpload, busy, disabled }) {
  const ref = useRef(null);
  const [name, setName] = useState("");
  return (
    <div className={box}>
      <input ref={ref} type="file" accept={accept} className="hidden"
             onChange={(e) => setName(e.target.files?.[0]?.name || "")} />
      <button type="button" className="text-xs font-semibold text-primary-700 hover:underline" disabled={disabled}
              onClick={() => ref.current?.click()}>
        {name || "Choose file…"}
      </button>
      <button
        type="button"
        className={btnPrimary}
        disabled={busy || disabled}
        onClick={async () => {
          const file = ref.current?.files?.[0];
          if (!file) return toast.error("Choose a file first.");
          const fd = new FormData();
          fd.append("file", file);
          const res = await onUpload(fd);
          if (res) {
            ref.current.value = "";
            setName("");
          }
        }}
      >
        <Upload className="w-3.5 h-3.5" /> {label}
      </button>
    </div>
  );
}

// ── day-wise targets (target + collections pages) ────────────────────────────

function DayTargetUpload({ pageKey, month, canEdit }) {
  const { run, busy } = useWrite(pageKey);
  if (!canEdit) return null;
  return (
    <Group>
      <Label>Day-wise targets</Label>
      <button type="button" className={btnGhost} onClick={() => downloadTargetTemplate(month).catch((e) => notifyError(e))}>
        <Download className="w-3.5 h-3.5" /> Download format
      </button>
      <FileUpload
        label="Upload"
        busy={busy}
        onUpload={(fd) => run(() => uploadTargetFile(fd),
          (r) => `Uploaded ${r.days ?? 0} days (${r.from ?? "—"} → ${r.to ?? "—"}), ${r.values ?? 0} values`
            + (r.bad_dates ? `, ${r.bad_dates} rows skipped` : ""))}
      />
      <button
        type="button"
        className={btnGhost}
        disabled={busy}
        onClick={() => {
          if (!window.confirm(`Remove uploaded day-wise targets for ${month}?`)) return;
          run(() => clearTargets(month), "Cleared");
        }}
      >
        <Trash2 className="w-3.5 h-3.5" /> Clear upload
      </button>
    </Group>
  );
}

// ── per-page bars ────────────────────────────────────────────────────────────

/** Lender × fresh/repeat month targets (11-Dec-2026). The overall target becomes their sum. */
function SegmentTargets({ lenders, grid, setGrid, canEdit }) {
  const segs = buildSegments(grid);
  const tot = segmentTotals(segs);
  const cell = "px-2 py-1";
  const num = "w-24 px-2 py-1 rounded border border-gray-200 text-xs font-medium outline-none";
  const set = (k, m, v) => setGrid((g) => ({ ...g, [k]: { ...g[k], [m]: v } }));
  const keys = Object.keys(grid);
  if (!keys.length) return null;
  return (
    <div className="w-full overflow-x-auto">
      <div className="text-xs font-semibold text-gray-600 mb-1">
        Lender × fresh / repeat targets (optional — when set, the overall target = their sum)
      </div>
      <table className="text-xs border-collapse">
        <thead>
          <tr className="text-gray-500">
            <th className={`${cell} text-left`}>Lender</th>
            <th className={`${cell} text-left`}>Customer</th>
            <th className={`${cell} text-left`}>Disbursals</th>
            <th className={`${cell} text-left`}>Amount ₹</th>
            <th className={`${cell} text-left`}>AF payments</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const [lender, ctype] = k.split("|");
            return (
              <tr key={k}>
                <td className={`${cell} font-medium text-gray-700`}>{lender.split(" ")[0]}</td>
                <td className={`${cell} text-gray-600`}>{ctype === CUSTOMER_TYPES[0] ? "Fresh" : "Repeat"}</td>
                {["disb_count", "disb_amount", "af"].map((m) => (
                  <td key={m} className={cell}>
                    <input type="number" min="0" className={num} disabled={!canEdit} value={grid[k][m] ?? ""}
                           onChange={(e) => set(k, m, e.target.value)} />
                  </td>
                ))}
              </tr>
            );
          })}
          {segs.length > 0 && (
            <tr className="font-semibold text-gray-700 border-t border-gray-200">
              <td className={cell} colSpan={2}>Total (overall target)</td>
              <td className={cell}>{tot.count.toLocaleString("en-IN")}</td>
              <td className={cell}>
                ₹{tot.amount.toLocaleString("en-IN")}
                {tot.ats ? ` · ATS ₹${Math.round(tot.ats).toLocaleString("en-IN")}` : ""}
              </td>
              <td className={cell}>{tot.af != null ? tot.af.toLocaleString("en-IN") : "ratio below"}</td>
            </tr>
          )}
        </tbody>
      </table>
      {lenders.length === 0 && <div className="text-[11px] text-gray-400">No lenders in the data yet.</div>}
    </div>
  );
}

function TargetBar({ filters, data, meta, user }) {
  const month = (filters.pageParams.month || data?.month || thisMonth()).slice(0, 7);
  // Prefill from the page response like the portal (intel.html:231 `d?.target_inputs`), so the
  // bar needs only the page's own permission (GET /intel/rules needs dash.rules). Only use
  // the response once it is for the month shown.
  const saved = (data?.month === month && data?.target_inputs) || {};
  const [form, setForm] = useState({});
  useEffect(() => {
    setForm({
      disb_amount: saved.disb_amount ?? "",
      ats: saved.ats ?? "",
      af_to_disb_pct: saved.af_to_disb_pct ?? "",
      signup_to_af_pct: saved.signup_to_af_pct ?? "",
      coll_amount: saved.coll_amount ?? "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, data?.month, JSON.stringify(saved)]);
  const savedSegs = (data?.month === month && data?.target_segments) || [];
  const lenders = meta?.lenders || [];
  const [grid, setGrid] = useState({});
  useEffect(() => {
    setGrid(segmentGrid(lenders, savedSegs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, data?.month, JSON.stringify(savedSegs), lenders.join("|")]);
  const canEdit = hasPermission(user, "dash.targets.edit");
  const { run, busy } = useWrite("target");
  const field = (k, label, w = "w-24", step) => (
    <div className={box}>
      <Label>{label}</Label>
      <input type="number" step={step} className={`${input} ${w}`} value={form[k] ?? ""} disabled={!canEdit}
             onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
    </div>
  );
  const dflt = data?.month === month ? data?.target_default : null;
  /* <details> is stateful here on purpose: typing in a target field
   * re-renders TargetBar, and a bare open={...} prop can slam the panel
   * shut mid-edit. Track the user's own toggle, and re-open only when the
   * month changes to one with no saved target. */
  const [openTargets, setOpenTargets] = useState(false);
  useEffect(() => { setOpenTargets(Boolean(dflt)); }, [month, dflt]);
  return (
    <>
      {dflt && (
        <div className="w-full basis-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-800">
          <b>Default target shown.</b> No target is saved for {monthLabel(month)}, so the page uses{" "}
          <b>{dflt.label}</b>&apos;s target (prefilled below) to show how the month is tracking.{" "}
          {canEdit ? "Check or change the values and press Save target to keep them for this month."
                   : "Ask someone with target-edit access to save this month's target."}
        </div>
      )}
      <Group>
        {/* Month stays outside the accordion: it is the page filter, not a
            target input, so it must be reachable without expanding. */}
        <div className={box}>
          <Label>Month</Label>
          <input type="month" className={input} value={month} onChange={(e) => filters.setPageParam("month", e.target.value)} />
        </div>
      </Group>

      {/* 15-Dec-2026: the target editor is long (five inputs, the lender x
          fresh/repeat grid and the day-wise upload) and is read far more
          often than it is edited, so it collapses. Native <details> --
          same idiom as collections/Definitions.jsx: no dependency, and
          keyboard + find-in-page work for free. Opens by itself when no
          target is saved for the month, so the amber nudge stays actionable. */}
      <details className="w-full basis-full group" open={openTargets}
               onToggle={(e) => setOpenTargets(e.currentTarget.open)}>
        <summary className="cursor-pointer select-none text-xs font-semibold text-gray-700 px-3 py-2 rounded-xl bg-white border border-gray-200 shadow-sm inline-flex items-center gap-2">
          <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
          Monthly targets — {monthLabel(month)}
          <span className="font-normal text-gray-500">
            {form.disb_amount ? `· target ₹${Number(form.disb_amount).toLocaleString("en-IN")}` : "· not set"}
          </span>
        </summary>

        <div className="mt-2 flex flex-wrap items-center gap-2">
        {field("disb_amount", "Target ₹", "w-32")}
        {field("ats", "ATS ₹", "w-20")}
        {field("af_to_disb_pct", "AF→disb %", "w-16", "0.01")}
        {field("signup_to_af_pct", "Signup→AF %", "w-16", "0.01")}
        {field("coll_amount", "Collection ₹", "w-28")}
        {canEdit && (
          <button
            type="button"
            className={btnPrimary}
            disabled={busy}
            onClick={() => {
              const payload = { month, note: `target ${month}` };
              for (const [k, v] of Object.entries(form)) if (v !== "") payload[k] = Number(v);
              payload.segments = buildSegments(grid);
              run(() => saveTargetInputs(payload), "Target saved", { rules: true });
            }}
          >
            <Save className="w-3.5 h-3.5" /> Save target
          </button>
        )}
        </div>

        <div className="mt-3 space-y-3">
          <SegmentTargets lenders={lenders} grid={grid} setGrid={setGrid} canEdit={canEdit} />
          <DayTargetUpload pageKey="target" month={month} canEdit={canEdit} />
        </div>
      </details>
    </>
  );
}

function DailyBar({ filters, data }) {
  const p = filters.pageParams;
  const cmp = p.cmp || "dod";
  // Default day = the day the backend used (latest data day), not the browser's today.
  return (
    <Group>
      <div className={box}>
        <Label>Day</Label>
        <input type="date" className={input} value={p.day || data?.day || todayStr()} onChange={(e) => filters.setPageParam("day", e.target.value)} />
      </div>
      <Label>Compare with</Label>
      <Seg value={cmp} onChange={(v) => filters.update({ cmp: v, best_by: v === "best" ? p.best_by : null })}
           options={[["dod", "Previous day"], ["wow", "Same weekday last week"], ["mom", "Same date last month"], ["best", "Best day so far"]]} />
      {cmp === "best" && (
        <>
          <Label>Best by</Label>
          <Seg value={p.best_by || "disbursed"} onChange={(v) => filters.setPageParam("best_by", v)}
               options={[["disbursed", "Disbursals"], ["af_paid", "AF payments"], ["signups", "Journeys started"]]} />
        </>
      )}
      <Label>History</Label>
      <Seg value={p.hist || "14"} onChange={(v) => filters.setPageParam("hist", v)} options={[["7", "7 d"], ["14", "14 d"], ["30", "30 d"]]} />
      <FollowUp filters={filters} />
    </Group>
  );
}

function FollowUp({ filters }) {
  return (
    <>
      <Label>Follow-up</Label>
      <Seg value={filters.pageParams.follow || "7"} onChange={(v) => filters.setPageParam("follow", v)}
           options={[["7", "7 d"], ["30", "30 d"]]} />
    </>
  );
}

function MonthlyBar({ filters }) {
  const p = filters.pageParams;
  return (
    <Group>
      <div className={box}>
        <Label>Month</Label>
        <input type="month" className={input} value={(p.month || thisMonth()).slice(0, 7)}
               onChange={(e) => filters.setPageParam("month", e.target.value)} />
      </div>
      <Seg value={p.mode || "matched"} onChange={(v) => filters.setPageParam("mode", v)}
           options={[["matched", "Matched days (MTD)"], ["full", "Full months"]]} />
      <FollowUp filters={filters} />
    </Group>
  );
}

function QuarterlyBar({ filters }) {
  const p = filters.pageParams;
  const qs = buildFyQuarters();
  return (
    <Group>
      <div className={box}>
        <Label>Quarter</Label>
        <select className={`${input} cursor-pointer`} value={p.quarter || qs[0]?.value}
                onChange={(e) => filters.setPageParam("quarter", e.target.value)}>
          {qs.map((q) => <option key={q.value} value={q.value}>{q.label}</option>)}
        </select>
      </div>
      <Seg value={p.mode || "matched"} onChange={(v) => filters.setPageParam("mode", v)}
           options={[["matched", "Matched days (QTD)"], ["full", "Full quarters"]]} />
      <FollowUp filters={filters} />
    </Group>
  );
}

function YearlyBar({ filters }) {
  const p = filters.pageParams;
  const y = new Date().getFullYear();
  return (
    <Group>
      <Seg value={p.year_type || "fy"} onChange={(v) => filters.setPageParam("year_type", v)}
           options={[["fy", "Financial year (Apr–Mar)"], ["cy", "Calendar year"]]} />
      <div className={box}>
        <Label>Year starting</Label>
        <select className={`${input} cursor-pointer`} value={p.year || ""} onChange={(e) => filters.setPageParam("year", e.target.value)}>
          <option value="">Current</option>
          {[y, y - 1, y - 2].map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
      <Seg value={p.mode || "ytd"} onChange={(v) => filters.setPageParam("mode", v)}
           options={[["ytd", "Year to date"], ["full", "Full years"]]} />
    </Group>
  );
}

function ForecastBar({ filters }) {
  const p = filters.pageParams;
  const pctOpt = (vals) => vals.map((v) => <option key={v} value={v}>{v > 0 ? "+" : ""}{v}%</option>);
  return (
    <Group>
      <Label>Horizon</Label>
      <Seg value={p.horizon || "7"} onChange={(v) => filters.setPageParam("horizon", v)}
           options={[["7", "7 days"], ["15", "15 days"], ["30", "30 days"]]} />
      <div className={box}>
        <Label>Lead supply</Label>
        <select className={`${input} cursor-pointer`} value={p.supply_adj || "0"}
                onChange={(e) => filters.setPageParam("supply_adj", e.target.value === "0" ? null : e.target.value)}>
          {pctOpt([-40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60])}
        </select>
      </div>
      <div className={box}>
        <Label>AF price</Label>
        <select className={`${input} cursor-pointer`} value={p.price_adj || "0"}
                onChange={(e) => filters.setPageParam("price_adj", e.target.value === "0" ? null : e.target.value)}>
          {pctOpt([-30, -20, -10, 0, 10, 20, 30])}
        </select>
      </div>
    </Group>
  );
}

function LenderBar({ filters, data }) {
  const p = filters.pageParams;
  const shown = (data?.lender || "").split(" ")[0] || "—";
  return (
    <Group>
      <span className="text-xs text-gray-500">
        Showing <b className="text-gray-800">{shown}</b>
        {!filters.lf && " (pick a lender in the lender filter above)"}
      </span>
      <Label>Top-5 rank by</Label>
      <Seg value={p.top_mode || "count"} onChange={(v) => filters.setPageParam("top_mode", v)}
           options={[["count", "Disbursal count"], ["pct", "Disbursed / signups %"]]} />
      <Label>Bottom-5 rank by</Label>
      <Seg value={p.bottom_mode || "count"} onChange={(v) => filters.setPageParam("bottom_mode", v)}
           options={[["count", "Rejection count"], ["pct", "Rejected / signups %"]]} />
    </Group>
  );
}

function SegmentsBar({ filters, data }) {
  const S = data?.segments || { employment_type: "Employment", gender: "Gender", age_band: "Age", state: "State", repeat: "Customer history" };
  return (
    <Group>
      <Label>Group by</Label>
      <Seg value={filters.pageParams.segment || data?.segment || "employment_type"}
           onChange={(v) => filters.setPageParam("segment", v)} options={Object.entries(S)} />
    </Group>
  );
}

function DayFunnelBar({ filters }) {
  return (
    <Group>
      <Label>Show</Label>
      <Seg value={filters.pageParams.dview || "current"} onChange={(v) => filters.setPageParam("dview", v)}
           options={[["current", "Current status (where each application is now)"], ["reached", "Steps reached"]]} />
      <span className="text-xs text-gray-400">Tip: pick a date range above — one row per application date.</span>
    </Group>
  );
}

function CommitInput({ label, value, onCommit, type = "text", width = "w-20", title }) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  return (
    <div className={box} title={title}>
      <Label>{label}</Label>
      <input type={type} className={`${input} ${width}`} value={v}
             onChange={(e) => setV(e.target.value)}
             onBlur={() => String(v) !== String(value ?? "") && onCommit(v)}
             onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    </div>
  );
}

/**
 * "As of: Now | End of selected dates" (11-Dec-2026). Default = now; the
 * other option sends as_of=range_end (kept in the URL like other filters) and
 * the backend shows overdue / DPD / backlog as they stood at the end of the
 * last selected date (IST). When the range ends today both give the same numbers.
 */
function AsOfSwitch({ filters }) {
  const v = filters.pageParams.as_of === "range_end" ? "range_end" : "now";
  return (
    <div className="flex items-center gap-2"
         title="Now = overdue, DPD and backlog as they stand now. End of selected dates = as they stood at the end of the last selected date (IST): later payments ignored, later loans excluded.">
      <Label>As of</Label>
      <Seg value={v} onChange={(x) => filters.setPageParam("as_of", x === "range_end" ? x : null)}
           options={[["now", "Now"], ["range_end", "End of selected dates"]]} />
    </div>
  );
}

function OverviewBar({ filters }) {
  return (
    <Group>
      <AsOfSwitch filters={filters} />
      <span className="text-xs text-gray-400">applies to &quot;Needs attention&quot;</span>
    </Group>
  );
}

function CollectionsBar({ filters, data, user }) {
  const p = filters.pageParams;
  const month = (p.month || thisMonth()).slice(0, 7);
  const canRules = hasPermission(user, "dash.rules.edit");
  const canTargets = hasPermission(user, "dash.targets.edit");
  const { run, busy } = useWrite("collections");
  const [amt, setAmt] = useState("");
  return (
    <>
      <Group>
        <AsOfSwitch filters={filters} />
        <CommitInput label="Ageing buckets (days)" width="w-36" value={p.buckets || data?.buckets || "7,15,30,60,90"}
                     title="upper limit of each DPD bucket, comma separated"
                     onCommit={(v) => filters.setPageParam("buckets", v)} />
        <CommitInput label="NPA after (days)" type="number" width="w-16" value={p.npa_days || data?.npa_days || 90}
                     onCommit={(v) => filters.setPageParam("npa_days", v)} />
        <div className={box}>
          <Label>Month</Label>
          <input type="month" className={input} value={month} onChange={(e) => filters.setPageParam("month", e.target.value)} />
        </div>
        {canRules && (
          <>
            <div className={box}>
              <Label>Collection target ₹ (month)</Label>
              <input type="number" className={`${input} w-28`} value={amt} onChange={(e) => setAmt(e.target.value)} />
            </div>
            <button type="button" className={btnPrimary} disabled={busy || amt === ""}
                    onClick={() => run(() => saveCollectionTarget({ month, coll_amount: Number(amt) }), "Collection target saved", { rules: true })}>
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          </>
        )}
      </Group>
      <DayTargetUpload pageKey="collections" month={month} canEdit={canTargets} />
    </>
  );
}

function NpaBar({ filters, data, user }) {
  const p = filters.pageParams;
  const npaDays = p.npa_days || data?.npa_days || 90;
  const { run, busy } = useWrite("npa");
  return (
    <Group>
      <CommitInput label="Classify as NPA after (days past due)" type="number" width="w-16" value={npaDays}
                   onCommit={(v) => filters.setPageParam("npa_days", v)} />
      {hasPermission(user, "dash.rules.edit") && (
        <button type="button" className={btnGhost} disabled={busy}
                onClick={() => run(() => saveDefaultNpaDays({ npa_days: Number(npaDays) }), `Default NPA days set to ${npaDays}`, { rules: true })}>
          Make this the default
        </button>
      )}
      <Label>View</Label>
      <Seg value={p.grain || data?.grain || "daily"} onChange={(v) => filters.setPageParam("grain", v)}
           options={[["daily", "Daily"], ["monthly", "Monthly"], ["yearly", "Yearly"]]} />
    </Group>
  );
}

function AllocBar({ filters, data, user }) {
  const canEdit = hasPermission(user, "dash.alloc.edit");
  const { run, busy } = useWrite("alloc");
  const [within, setWithin] = useState(0);
  const dl = (fn) => fn().catch((e) => notifyError(e));
  return (
    <Group>
      <Seg value={filters.pageParams.grain || data?.grain || "daily"} onChange={(v) => filters.setPageParam("grain", v)}
           options={[["daily", "Daily"], ["monthly", "Monthly"]]} />
      <button type="button" className={btnGhost} onClick={() => dl(downloadAllocTemplate)}>
        <Download className="w-3.5 h-3.5" /> Download format
      </button>
      {canEdit && (
        <>
          <button type="button" className={btnGhost} onClick={() => dl(() => downloadUnmappedCases(within))}>
            <Download className="w-3.5 h-3.5" /> Download unmapped cases
          </button>
          <div className={box} title="also include loans due in the next N days">
            <Label>incl. due within</Label>
            <input type="number" className={`${input} w-14`} value={within} min={0}
                   onChange={(e) => setWithin(Math.max(0, Number(e.target.value) || 0))} />
            <Label>days</Label>
          </div>
          <FileUpload
            label="Upload allocation"
            busy={busy}
            onUpload={(fd) => run(() => uploadAllocFile(fd), (r) => {
              const errs = Array.isArray(r.errors) ? r.errors : [];
              return `${r.new ?? 0} new, ${r.changed ?? 0} re-allocated, ${r.unassigned ?? 0} unassigned, ${r.unchanged ?? 0} unchanged`
                + (errs.length ? ` · ${errs.length} errors: ${errs.slice(0, 3).join("; ")}` : "");
            })}
          />
        </>
      )}
    </Group>
  );
}

const EXPENSE_CATEGORIES = ["Salaries", "Rent", "Tools & software", "Marketing", "Agency / collection cost",
  "Legal & compliance", "Travel", "Other"];

function EconomicsBar({ user }) {
  const canEdit = hasPermission(user, "dash.expenses.edit");
  const { run, busy } = useWrite("economics");
  const [e, setE] = useState({ day: todayStr(), category: "", description: "", amount: "" });
  const [delId, setDelId] = useState("");
  if (!canEdit) return null;
  return (
    <Group>
      <Label>Add expense</Label>
      <div className={box}><input type="date" className={input} value={e.day} onChange={(x) => setE({ ...e, day: x.target.value })} /></div>
      <div className={box}>
        <input className={`${input} w-52`} placeholder="category (Salaries, Rent, Tools…)" list="intel-exp-cats"
               value={e.category} onChange={(x) => setE({ ...e, category: x.target.value })} />
        <datalist id="intel-exp-cats">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      <div className={box}><input className={`${input} w-44`} placeholder="description" value={e.description}
                                  onChange={(x) => setE({ ...e, description: x.target.value })} /></div>
      <div className={box}><input type="number" className={`${input} w-24`} placeholder="₹ amount" value={e.amount}
                                  onChange={(x) => setE({ ...e, amount: x.target.value })} /></div>
      <button type="button" className={btnPrimary} disabled={busy || !e.category || e.amount === ""}
              onClick={async () => {
                const r = await run(() => addExpense({ ...e, amount: Number(e.amount) }), "Expense added");
                if (r) setE({ ...e, description: "", amount: "" });
              }}>
        Add
      </button>
      <div className={box}>
        <Label>Delete ID</Label>
        <input type="number" className={`${input} w-16`} value={delId} onChange={(x) => setDelId(x.target.value)} />
      </div>
      <button type="button" className={btnGhost} disabled={busy || !delId}
              onClick={() => {
                if (!window.confirm(`Delete expense ${delId}?`)) return;
                run(() => deleteExpense(Number(delId)), "Expense deleted").then((r) => r && setDelId(""));
              }}>
        <Trash2 className="w-3.5 h-3.5" /> Delete
      </button>
    </Group>
  );
}

function LimitsBar({ data, meta, user }) {
  const canEdit = hasPermission(user, "dash.limits.edit");
  const rows = data?.limits?.length
    ? data.limits
    : (meta?.lenders || []).map((l) => ({ lender: l, name: l.split(" ")[0], limit: null }));
  const [vals, setVals] = useState({});
  const [from, setFrom] = useState(todayStr());
  const { run, busy } = useWrite("limits");
  useEffect(() => {
    setVals(Object.fromEntries(rows.map((r) => [r.lender, r.limit ?? ""])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  if (!rows.length) return null;
  return (
    <Group>
      {rows.map((r) => (
        <div key={r.lender} className={box}>
          <Label>{r.name || r.lender.split(" ")[0]} limit ₹</Label>
          <input type="number" className={`${input} w-32`} disabled={!canEdit} value={vals[r.lender] ?? ""}
                 onChange={(e) => setVals((v) => ({ ...v, [r.lender]: e.target.value }))} />
        </div>
      ))}
      {canEdit && (
        <>
          <div className={box}><Label>from</Label>
            <input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <button type="button" className={btnPrimary} disabled={busy}
                  onClick={() => run(() => saveLimits({
                    lender_limits: rows.map((r) => ({ lender: r.lender, limit: Number(vals[r.lender]) || 0, effective_from: from })),
                  }), "Lender limits saved", { rules: true })}>
            <Save className="w-3.5 h-3.5" /> Save limits
          </button>
        </>
      )}
    </Group>
  );
}

function StandardsBar({ data, meta, user }) {
  const canEdit = hasPermission(user, "dash.standards.edit");
  const list = data?.standards?.length ? data.standards : meta?.standards || [];
  const [vals, setVals] = useState({});
  const { run, busy } = useWrite("standards");
  useEffect(() => {
    setVals(Object.fromEntries(list.map((s) => [s.key, { value: s.value ?? "", direction: s.direction || "higher" }])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, meta]);
  if (!list.length) return null;
  return (
    <Group>
      {list.map((s) => (
        <div key={s.key} className={box}>
          <Label>{s.label}</Label>
          <input type="number" step="0.01" placeholder="%" className={`${input} w-16`} disabled={!canEdit}
                 value={vals[s.key]?.value ?? ""}
                 onChange={(e) => setVals((v) => ({ ...v, [s.key]: { ...v[s.key], value: e.target.value } }))} />
          <select className={`${input} cursor-pointer`} disabled={!canEdit} value={vals[s.key]?.direction || "higher"}
                  onChange={(e) => setVals((v) => ({ ...v, [s.key]: { ...v[s.key], direction: e.target.value } }))}>
            <option value="higher">≥ good</option>
            <option value="lower">≤ good</option>
          </select>
        </div>
      ))}
      {canEdit && (
        <button type="button" className={btnPrimary} disabled={busy}
                onClick={() => {
                  const standards = {};
                  for (const [k, v] of Object.entries(vals)) {
                    if (v?.value !== "" && v?.value != null) standards[k] = { value: Number(v.value), direction: v.direction };
                  }
                  run(() => saveStandards({ standards }), "Standards saved", { rules: true });
                }}>
          <Save className="w-3.5 h-3.5" /> Save standards
        </button>
      )}
    </Group>
  );
}

// Paging, page size, sorting, infinite scroll and the CSV of all matching rows
// live in the Journeys table itself (PagedSectionTable). This bar holds the
// page-level search, which also drives the "Matching journeys" KPI.
function LeadsBar({ filters, data }) {
  const p = filters.pageParams;
  const [q, setQ] = useState(p.q || "");
  useEffect(() => setQ(p.q || ""), [p.q]);
  // debounced: typing searches after a pause; Enter searches at once
  useEffect(() => {
    const t = setTimeout(() => {
      if ((q || "") !== (p.q || "")) filters.update({ q: q.trim() || null, after: null, page: null });
    }, 400);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // drop a stale legacy cursor from old links (it belonged to other filters)
  useEffect(() => {
    if (p.after || p.page) filters.update({ after: null, page: null });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Group>
      <div className={box}>
        <Search className="w-4 h-4 text-gray-400" />
        <input className={`${input} min-w-[260px]`} placeholder="customer, application, phone, channel, state…"
               value={q} maxLength={80} onChange={(e) => setQ(e.target.value)}
               onKeyDown={(e) => e.key === "Enter" && filters.update({ q: q.trim() || null, after: null, page: null })} />
      </div>
      {data?.total != null && (
        <span className="text-xs text-gray-500">{data.total.toLocaleString("en-IN")} matching journeys</span>
      )}
      <span className="text-[11px] text-gray-400">Phone search: full 10-digit number only.</span>
    </Group>
  );
}

/** In-funnel now (11-Dec-2026): signup window + which list the table shows. */
function InFunnelBar({ filters, data }) {
  const p = filters.pageParams;
  const w = data?.window;
  return (
    <Group>
      <Label>Signup window</Label>
      <Seg value={p.win || "5d"} onChange={(v) => filters.setPageParam("win", v === "5d" ? null : v)}
           options={[["5d", "Last 5 days to end date"], ["range", "Selected dates"], ["all", "All time"]]} />
      <Label>List</Label>
      <Seg value={p.list || "all"} onChange={(v) => filters.setPageParam("list", v === "all" ? null : v)}
           options={[["all", "Everyone"], ["af_not_paid", "AF not paid"], ["af_paid_pending", "AF paid — pending"],
                     ["rfd", "Ready for disbursal"]]} />
      {w && (
        <span className="text-xs text-gray-500">
          Signups {w.from ? `${w.from} → ` : "up to "}{w.to} · status as of now
        </span>
      )}
    </Group>
  );
}

const BARS = {
  infunnel: InFunnelBar,
  overview: OverviewBar,
  target: TargetBar,
  daily: DailyBar,
  monthly: MonthlyBar,
  quarterly: QuarterlyBar,
  yearly: YearlyBar,
  forecast: ForecastBar,
  lender: LenderBar,
  segments: SegmentsBar,
  dayfunnel: DayFunnelBar,
  collections: CollectionsBar,
  npa: NpaBar,
  alloc: AllocBar,
  economics: EconomicsBar,
  limits: LimitsBar,
  standards: StandardsBar,
  leads: LeadsBar,
};

export default function PageBar({ pageKey, ...props }) {
  const { user } = useAuth();
  const Bar = BARS[pageKey];
  if (!Bar) return null;
  return (
    <div className="card p-3 flex flex-col gap-3">
      <Bar user={user} {...props} />
    </div>
  );
}
