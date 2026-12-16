import { useCallback, useMemo, useState } from "react";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayStr = toDateStr(new Date());
export const daysAgo = (n) => toDateStr(new Date(Date.now() - n * 864e5));

const monthBoundsPrev = () => {
  const n = new Date();
  const prevEnd = new Date(n.getFullYear(), n.getMonth(), 0);
  const prevStart = new Date(prevEnd.getFullYear(), prevEnd.getMonth(), 1);
  return [toDateStr(prevStart), toDateStr(prevEnd)];
};

export const PRESETS = [
  ["All time", null, null],
  ["Last 7 days", daysAgo(6), todayStr],
  ["Last 30 days", daysAgo(29), todayStr],
  ["MTD", `${todayStr.slice(0, 7)}-01`, todayStr],
];

export const ENTERPRISE_PRESETS = [
  ["Today", todayStr, todayStr],
  ["Yesterday", daysAgo(1), daysAgo(1)],
  ["Last 7 days", daysAgo(6), todayStr],
  ["Last 15 days", daysAgo(14), todayStr],
  ["Last 30 days", daysAgo(29), todayStr],
  ["Last 90 days", daysAgo(89), todayStr],
  ["MTD", `${todayStr.slice(0, 7)}-01`, todayStr],
  ["Prev month", ...monthBoundsPrev()],
  ["All time", null, null],
];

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
export function useRpmFilter(initial = "Last 30 days") {
  const preset = PRESETS.find((p) => p[0] === initial) || PRESETS[2];
  const [range, setRange] = useState({ label: preset[0], from: preset[1], to: preset[2] });
  const [lender, setLender] = useState("");
  return {
    range, setRange, lender, setLender,
    filter: { dateFrom: range.from, dateTo: range.to, lender },
  };
}

/** Multi-dimensional Enterprise BI filter state with chip summaries & preset serialization. */
export function useEnterpriseFilter(initialPreset = "Last 30 days") {
  const preset = ENTERPRISE_PRESETS.find((p) => p[0] === initialPreset) || ENTERPRISE_PRESETS[4];
  const [range, setRange] = useState({ label: preset[0], from: preset[1], to: preset[2] });
  const [dims, setDims] = useState(EMPTY_EXTRA);

  const setDim = useCallback((key, value) => {
    setDims((prev) => ({ ...prev, [key]: value }));
  }, []);

  const clearAll = useCallback(() => {
    setRange({ label: preset[0], from: preset[1], to: preset[2] });
    setDims(EMPTY_EXTRA);
  }, [preset]);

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
