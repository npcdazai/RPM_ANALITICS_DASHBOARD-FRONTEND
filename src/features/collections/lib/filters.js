import { useSyncExternalStore } from "react";
import { ms, todayIST } from "./format";

/*
 * One selection shared by every Collections MIS tab (lender, due date range,
 * as-of date and each tab's own toggles), remembered in this browser until
 * "Reset all" — the collections team works through the tabs with the same
 * selection, as in the original portal. Plain external store (no Redux slice:
 * nothing else in the app reads it).
 */

const KEY = "qm_collections_mis_v1";
export const DEFAULTS = {
  lender: "all", from: null, to: null, asof: null, // asof null = today (IST)
  breakdown: false, chart: "amt", pmode: "month", palign: "calendar", paymode: "month",
  mommonth: null, momview: "day", npa: null, openRows: [],
};

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!o || typeof o !== "object") return { ...DEFAULTS };
    const s = { ...DEFAULTS, ...o };
    if (!["all", "ruloans", "fintree"].includes(s.lender)) s.lender = "all";
    if (s.asof && s.asof > todayIST()) s.asof = null;
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}

let state = load();
const listeners = new Set();

function emit() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ }
  for (const l of listeners) l();
}

export function setCollFilters(patch) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  emit();
}

export function resetCollFilters() {
  state = { ...DEFAULTS };
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  for (const l of listeners) l();
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const snapshot = () => state;

/** Resolved selection: as-of (today when unset) and the due date range (default: 1st of the as-of month → as-of). */
export function resolve(s, today = todayIST()) {
  const asof = s.asof || today;
  return { ...s, asof, from: s.from || ms(asof), to: s.to || asof, today };
}

export function useCollFilters() {
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  return resolve(s);
}

/** Validation message for the selection, "" when fine. */
export function validate(f) {
  if (!f.asof || f.asof > f.today) return "The as-of date cannot be in the future.";
  if (f.from > f.to) return "The due date range must start on or before it ends.";
  return "";
}
