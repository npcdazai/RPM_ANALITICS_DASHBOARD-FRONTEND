import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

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
/* One default for every page (30-Dec-2026). Pages used to open on Today, MTD or
   the last 7 / 30 days, so the same count looked different from page to page. */
export const DEFAULT_PRESET = "MTD";

/* ── The ONE shared filter (24-Dec-2026) ─────────────────────────────────────
 *
 * Dates, Lender (multi) and Channel (multi; a value is a raw channel key or
 * "group:<slug>") live in the URL so a link reproduces the view, are carried
 * to the next page by the sidebar and the tab strip (SHARED_FILTER_KEYS), and
 * are remembered in localStorage so opening a page from a bookmark without a
 * query string still starts where you left off.
 *
 * URL keys: preset, from, to, lender, channel. A preset other than Custom is
 * re-resolved against today on every read, so "MTD" saved yesterday is still
 * this month today; from/to only count for Custom.
 */
export const SHARED_FILTER_KEYS = ["preset", "from", "to", "lender", "channel"];
export const FILTER_STORAGE_KEY = "rpm.filters.v2";

const splitList = (v) =>
  (Array.isArray(v) ? v : String(v || "").split(","))
    .map((x) => String(x).trim()).filter(Boolean);

/** Unique, order-kept list. */
const uniq = (xs) => [...new Set(xs)];

/** Range for a preset label (re-resolved now), or Custom from/to. */
export function rangeFrom({ preset, from, to } = {}, fallback = DEFAULT_PRESET) {
  if (preset && preset !== CUSTOM) {
    const r = resolvePreset(PRESETS, preset);
    if (r) return { label: preset, ...r };
  }
  if (from || to || preset === CUSTOM) return { label: CUSTOM, from: from || null, to: to || null };
  const r = resolvePreset(PRESETS, fallback) || resolvePreset(PRESETS, DEFAULT_PRESET);
  return { label: resolvePreset(PRESETS, fallback) ? fallback : DEFAULT_PRESET, ...r };
}

/**
 * Filter state from a query string. `null` when the URL carries none of the
 * shared keys (the caller then falls back to localStorage, then the page
 * default).
 */
export function parseFilterSearch(search) {
  const q = new URLSearchParams(search || "");
  if (!SHARED_FILTER_KEYS.some((k) => q.has(k))) return null;
  return {
    preset: q.get("preset") || (q.get("from") || q.get("to") ? CUSTOM : ""),
    from: q.get("from") || "",
    to: q.get("to") || "",
    lenders: uniq(splitList(q.get("lender"))),
    channels: uniq(splitList(q.get("channel"))),
  };
}

/** Write state into a copy of `search` (other keys, e.g. ?tab=, are kept). */
export function writeFilterSearch(search, { range, lenders = [], channels = [] }) {
  const q = new URLSearchParams(search || "");
  for (const k of SHARED_FILTER_KEYS) q.delete(k);
  if (range?.label) q.set("preset", range.label);
  if (range?.label === CUSTOM) {
    if (range.from) q.set("from", range.from);
    if (range.to) q.set("to", range.to);
  }
  if (lenders.length) q.set("lender", lenders.join(","));
  if (channels.length) q.set("channel", channels.join(","));
  return q;
}

/** Only the shared keys of `search` -- what a link to another page carries. */
export function sharedFilterSearch(search) {
  const src = new URLSearchParams(search || "");
  const out = new URLSearchParams();
  for (const k of SHARED_FILTER_KEYS) {
    const v = src.get(k);
    if (v) out.set(k, v);
  }
  return out;
}

/** `path` plus the shared filters of `search` (keeps a ?query already in path). */
export function withSharedFilters(path, search) {
  const [base, own = ""] = String(path).split("?");
  const q = new URLSearchParams(own);
  for (const [k, v] of sharedFilterSearch(search)) if (!q.has(k)) q.set(k, v);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export function loadStoredFilter(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(FILTER_STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return {
      preset: v.preset || "", from: v.from || "", to: v.to || "",
      lenders: uniq(splitList(v.lenders)), channels: uniq(splitList(v.channels)),
    };
  } catch {
    return null;
  }
}

export function saveStoredFilter({ range, lenders = [], channels = [] }, storage = globalThis.localStorage) {
  try {
    storage?.setItem(FILTER_STORAGE_KEY, JSON.stringify({
      preset: range?.label || "",
      from: range?.label === CUSTOM ? range.from || "" : "",
      to: range?.label === CUSTOM ? range.to || "" : "",
      lenders, channels,
    }));
  } catch {
    /* private mode / quota: the URL still carries the filter */
  }
}

/** The params a RapidMoney endpoint gets: comma-separated lists, "" = all. */
export function filterObject(range, lenders, channels) {
  return {
    dateFrom: range.from, dateTo: range.to,
    lender: lenders.join(","), channel: channels.join(","),
    lenders, channels,
  };
}

/**
 * Channel dropdown rows from /api/rpm/channels, old or new shape:
 *   new (contract F): [{value, label, kind: "group"|"channel", members?, n}]
 *   old:              [{channel, loans}]
 * -> [{value, label, kind, members, n}], groups first.
 */
export function normaliseChannelOptions(data) {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.rows) ? data.rows : [];
  const out = rows.map((r) => {
    if (r && r.value !== undefined) {
      return { value: String(r.value), label: r.label || String(r.value),
        kind: r.kind === "group" ? "group" : "channel", members: r.members || [], n: r.n ?? null };
    }
    return { value: String(r?.channel ?? ""), label: String(r?.channel ?? ""), kind: "channel",
      members: [], n: r?.loans ?? r?.n ?? null };
  }).filter((r) => r.value);
  return [...out.filter((r) => r.kind === "group"), ...out.filter((r) => r.kind !== "group")];
}

/**
 * The filter every RapidMoney page shares. Same return shape as before the
 * 24-Dec change (range, selectPreset, setCustomRange, reset, lender, channel,
 * filter) plus lenders / channels arrays. `lender` / `channel` are the
 * comma-joined strings the endpoints take; setLender / setChannel accept a
 * string or an array.
 */
export function useRpmFilter(initial = DEFAULT_PRESET, { fromStorage = true } = {}) {
  const [params, setParams] = useSearchParams();
  const search = params.toString();

  /* fromStorage=false: a page that must open on its own default (Overview:
     MTD) unless the URL says otherwise. It still writes what you pick. */
  const stored = () => (fromStorage ? loadStoredFilter() : null);

  const state = useMemo(() => {
    const src = parseFilterSearch(search) || stored();
    if (!src) return { range: rangeFrom({}, initial), lenders: [], channels: [] };
    return { range: rangeFrom(src, initial), lenders: src.lenders, channels: src.channels };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, initial, fromStorage]);

  const commit = useCallback((patch) => {
    setParams((prev) => {
      const cur = parseFilterSearch(prev.toString()) || stored();
      const base = cur
        ? { range: rangeFrom(cur, initial), lenders: cur.lenders, channels: cur.channels }
        : { range: rangeFrom({}, initial), lenders: [], channels: [] };
      const next = { ...base, ...(typeof patch === "function" ? patch(base) : patch) };
      saveStoredFilter(next);
      return writeFilterSearch(prev.toString(), next);
    }, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setParams, initial, fromStorage]);

  /* Pick a preset by label and resolve it against today. */
  const selectPreset = useCallback((label) => {
    commit((cur) => {
      const r = resolvePreset(PRESETS, label);
      return { range: r ? { label, ...r } : { ...cur.range, label: CUSTOM } };
    });
  }, [commit]);

  /* Typing a date is the custom case -- the label follows the dates rather
     than the other way round, so the chosen preset never contradicts the
     inputs sitting next to it. */
  const setCustomRange = useCallback((from, to) => {
    commit({ range: { label: CUSTOM, from: from || null, to: to || null } });
  }, [commit]);

  const setRange = useCallback((r) => {
    commit((cur) => ({ range: typeof r === "function" ? r(cur.range) : r }));
  }, [commit]);

  const setLenders = useCallback((v) => commit({ lenders: uniq(splitList(v)) }), [commit]);
  const setChannels = useCallback((v) => commit({ channels: uniq(splitList(v)) }), [commit]);

  const reset = useCallback(() => {
    commit({ range: rangeFrom({}, initial), lenders: [], channels: [] });
  }, [commit, initial]);

  const { range, lenders, channels } = state;
  const filter = useMemo(() => filterObject(range, lenders, channels), [range, lenders, channels]);

  /* Several parts at once (one URL write): {range?, lenders?, channels?}. */
  const apply = useCallback((patch) => {
    const p = {};
    if (patch?.range) p.range = patch.range;
    if (patch?.lenders) p.lenders = uniq(splitList(patch.lenders));
    if (patch?.channels) p.channels = uniq(splitList(patch.channels));
    commit(p);
  }, [commit]);

  return {
    range, setRange, selectPreset, setCustomRange, reset, apply,
    lenders, setLenders, channels, setChannels,
    lender: filter.lender, setLender: setLenders,
    channel: filter.channel, setChannel: setChannels,
    filter,
  };
}

/**
 * Lead explorer / Cohorts (round 2): the shared bar owns dates, Lender and
 * Channel; the enterprise panel keeps the other slices. -> one /bi/* filter.
 * `shared` is useRpmFilter().filter.
 */
export function mergeSharedIntoBi(biFilter = {}, shared = {}) {
  return {
    ...biFilter,
    dateFrom: shared.dateFrom ?? null,
    dateTo: shared.dateTo ?? null,
    lenders: shared.lenders || [],
    channel: shared.channel || "",
  };
}

/**
 * The enterprise panel's state with the shared filter folded in, so saved
 * presets store and restore the shared dates and lenders too.
 */
export function biStateWithShared(fState, rpmF) {
  return {
    ...fState,
    range: rpmF.range,
    snapshot: { range: rpmF.range, dims: { ...fState.dims, lenders: rpmF.lenders } },
    applySaved: (saved = {}) => {
      const { lenders, ...dims } = saved.dims || {};
      fState.applySaved({ dims });
      rpmF.apply({
        ...(saved.range ? { range: saved.range } : {}),
        lenders: lenders || [],
      });
    },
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

/**
 * Does this page honour the Lender / Channel filter? (contract F)
 *
 *   declared   page's own knowledge: {lender, channel} each true | false | "note"
 *              (a string means "not honoured, because <note>")
 *   endpoints  the /rpm/... paths the page calls
 *   metaMap    GET /api/rpm/meta/filter-support: {path: {lender, channel, note}}
 *   responses  response bodies; a dict with `filters_applied` overrides
 *
 * -> {lender: {enabled, note}, channel: {enabled, note}}. `enabled` is false
 * only when nothing on the page applies the filter (the control is shown
 * disabled with `note` as its tooltip); when some parts ignore it the control
 * stays on and `note` says which.
 */
export function resolveFilterSupport({ declared = {}, endpoints = [], metaMap = null, responses = [] } = {}) {
  const out = {};
  for (const dim of ["lender", "channel"]) {
    const yes = [];
    const no = [];
    const norm = (p) => String(p || "").replace(/^\/api/, "");
    const meta = metaMap && typeof metaMap === "object" ? metaMap : {};
    const metaByPath = Object.fromEntries(Object.entries(meta).map(([k, v]) => [norm(k), v]));
    for (const ep of endpoints) {
      const m = metaByPath[norm(ep)];
      if (!m || typeof m[dim] !== "boolean") continue;
      (m[dim] ? yes : no).push(m.note || norm(ep));
    }
    for (const r of responses) {
      const fa = r && !Array.isArray(r) && typeof r === "object" ? r.filters_applied : null;
      if (!fa || typeof fa[dim] !== "boolean") continue;
      (fa[dim] ? yes : no).push(fa.note || "one section");
    }
    const d = declared[dim];
    if (!yes.length && !no.length) {
      // Nothing from the server: the page's own declaration decides.
      if (d === false || typeof d === "string") {
        out[dim] = { enabled: false, note: typeof d === "string" ? d : `This page is not ${dim}-filtered.` };
      } else {
        out[dim] = { enabled: true, note: "" };
      }
      continue;
    }
    if (!yes.length && d !== true) {
      out[dim] = { enabled: false, note: [...new Set(no)].join("; ") || `This page is not ${dim}-filtered.` };
    } else {
      out[dim] = { enabled: true, note: no.length ? `Not applied to: ${[...new Set(no)].join("; ")}` : "" };
    }
  }
  return out;
}
