import { useCallback, useMemo, useState } from "react";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/*
 * Resolvers run when a preset is CLICKED, never at module load.
 *
 * Computing the dates once at import looks identical in testing and is wrong
 * in use: a dashboard left open overnight keeps yesterday's "Today" and goes
 * on querying the wrong day until someone reloads the tab. Local dates, not
 * toISOString(), for the same reason in reverse -- in IST that returns the
 * previous day between midnight and 05:30.
 */
export const today = () => toDateStr(new Date());
export const daysAgo = (n) => toDateStr(new Date(Date.now() - n * 864e5));
const monthStart = () => `${today().slice(0, 7)}-01`;
const yearStart = () => `${today().slice(0, 4)}-01-01`;

const monthBoundsPrev = () => {
  const n = new Date();
  const prevEnd = new Date(n.getFullYear(), n.getMonth(), 0);
  const prevStart = new Date(prevEnd.getFullYear(), prevEnd.getMonth(), 1);
  return { from: toDateStr(prevStart), to: toDateStr(prevEnd) };
};

/* The shared bar. Matches QuickMoney's period presets so the same question
   asked on either dashboard covers the same days. CUSTOM carries no resolver:
   the bar shows two date inputs instead. */
export const CUSTOM = "Custom";

export const PRESETS = [
  ["Today", () => ({ from: today(), to: today() })],
  ["Yesterday", () => ({ from: daysAgo(1), to: daysAgo(1) })],
  ["Last 7 days", () => ({ from: daysAgo(6), to: today() })],
  ["Last 30 days", () => ({ from: daysAgo(29), to: today() })],
  ["MTD", () => ({ from: monthStart(), to: today() })],
  ["Year to date", () => ({ from: yearStart(), to: today() })],
  ["All time", () => ({ from: null, to: null })],
];

export const ENTERPRISE_PRESETS = [
  ["Today", () => ({ from: today(), to: today() })],
  ["Yesterday", () => ({ from: daysAgo(1), to: daysAgo(1) })],
  ["Last 7 days", () => ({ from: daysAgo(6), to: today() })],
  ["Last 15 days", () => ({ from: daysAgo(14), to: today() })],
  ["Last 30 days", () => ({ from: daysAgo(29), to: today() })],
  ["Last 90 days", () => ({ from: daysAgo(89), to: today() })],
  ["MTD", () => ({ from: monthStart(), to: today() })],
  ["Year to date", () => ({ from: yearStart(), to: today() })],
  ["Prev month", monthBoundsPrev],
  ["All time", () => ({ from: null, to: null })],
];

/** Resolve a preset by label, now. Unknown or CUSTOM -> null. */
export function resolvePreset(list, label) {
  const hit = (list || []).find((p) => p[0] === label);
  return hit && hit[1] ? hit[1]() : null;
}

const EMPTY_EXTRA = {
  compareMode: "prev_period",
  lenders: [],
  sources: [],
  campaigns: [],
  mediums: [],
  stages: [],
  wfStatuses: [],
  loanStatuses: [],
  disbStatus: "",
  states: [],
  cities: [],
  empTypes: [],
  platforms: [],
  rejectionReason: "",
  customerType: "",
  loanAmtMin: "",
  loanAmtMax: "",
  tenureMin: "",
  tenureMax: "",
  incMin: "",
  incMax: "",
};

/** The filter the RapidMoney pages share, so every page behaves the same. */
export const DEFAULT_PRESET = "Today";

export function useRpmFilter(initial = DEFAULT_PRESET) {
  /* An unknown label falls back label AND dates together. Returning the
     unknown label with fallback dates is worse than either: the bar lights no
     button while showing a range nobody asked for. */
  const resolve = () => {
    const r = resolvePreset(PRESETS, initial);
    return r ? { label: initial, ...r }
             : { label: DEFAULT_PRESET, ...resolvePreset(PRESETS, DEFAULT_PRESET) };
  };
  const [range, setRange] = useState(resolve);
  const [lender, setLender] = useState("");
  const [channel, setChannel] = useState("");

  /* Pick a preset by label and resolve it against today. */
  const selectPreset = useCallback((label) => {
    setRange((prev) => {
      const r = resolvePreset(PRESETS, label);
      return r ? { label, ...r } : { ...prev, label: CUSTOM };
    });
  }, []);

  /* Typing a date is the custom case -- the label follows the dates rather
     than the other way round, so the chosen preset never contradicts the
     inputs sitting next to it. */
  const setCustomRange = useCallback((from, to) => {
    setRange({ label: CUSTOM, from: from || null, to: to || null });
  }, []);

  const reset = useCallback(() => {
    setRange(resolve());
    setLender("");
    setChannel("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  return {
    range, setRange, selectPreset, setCustomRange, reset,
    lender, setLender, channel, setChannel,
    filter: { dateFrom: range.from, dateTo: range.to, lender, channel },
  };
}

/** Multi-dimensional Enterprise BI filter state with chip summaries & preset serialization. */
export function useEnterpriseFilter(initialPreset = DEFAULT_PRESET) {
  const [range, setRange] = useState(() => ({
    label: initialPreset,
    ...(resolvePreset(ENTERPRISE_PRESETS, initialPreset)
        || resolvePreset(ENTERPRISE_PRESETS, "Last 30 days")),
  }));
  const [dims, setDims] = useState(EMPTY_EXTRA);

  const setDim = useCallback((key, value) => {
    setDims((prev) => ({ ...prev, [key]: value }));
  }, []);

  const clearAll = useCallback(() => {
    setRange({ label: initialPreset,
                ...(resolvePreset(ENTERPRISE_PRESETS, initialPreset)
                    || resolvePreset(ENTERPRISE_PRESETS, "Last 30 days")) });
    setDims(EMPTY_EXTRA);
  }, [initialPreset]);

  const applySaved = useCallback((saved = {}) => {
    if (saved.range) setRange(saved.range);
    if (saved.dims) setDims({ ...EMPTY_EXTRA, ...saved.dims });
  }, []);

  const filter = useMemo(
    () => ({ dateFrom: range.from, dateTo: range.to, ...dims }),
    [range.from, range.to, dims],
  );

  const chips = useMemo(() => {
    const out = [];
    const multiLabels = [
      ["lenders", "Lender"],
      ["sources", "Source"],
      ["campaigns", "Campaign"],
      ["mediums", "Medium"],
      ["stages", "Stage"],
      ["wfStatuses", "WF Status"],
      ["loanStatuses", "Loan Status"],
      ["states", "State"],
      ["cities", "City"],
      ["empTypes", "Employment"],
      ["platforms", "Platform"],
    ];
    for (const [k, lbl] of multiLabels) {
      for (const v of dims[k] || []) {
        out.push({
          key: `${k}:${v}`,
          label: `${lbl}: ${v}`,
          onRemove: () => setDims((p) => ({ ...p, [k]: (p[k] || []).filter((x) => x !== v) })),
        });
      }
    }
    const scalars = [
      ["disbStatus", "Disbursal"],
      ["customerType", "Customer"],
      ["rejectionReason", "Rejection"],
    ];
    for (const [k, lbl] of scalars) {
      if (dims[k]) {
        out.push({
          key: k,
          label: `${lbl}: ${dims[k]}`,
          onRemove: () => setDims((p) => ({ ...p, [k]: "" })),
        });
      }
    }
    if (dims.loanAmtMin !== "" || dims.loanAmtMax !== "") {
      out.push({
        key: "loanAmt",
        label: `Amount: ${dims.loanAmtMin || 0}–${dims.loanAmtMax || "∞"}`,
        onRemove: () => setDims((p) => ({ ...p, loanAmtMin: "", loanAmtMax: "" })),
      });
    }
    if (dims.incMin !== "" || dims.incMax !== "") {
      out.push({
        key: "inc",
        label: `Income: ${dims.incMin || 0}–${dims.incMax || "∞"}`,
        onRemove: () => setDims((p) => ({ ...p, incMin: "", incMax: "" })),
      });
    }
    return out;
  }, [dims]);

  return {
    range, setRange, dims, setDim, setDims,
    clearAll, applySaved, chips, filter,
    snapshot: { range, dims },
  };
}
