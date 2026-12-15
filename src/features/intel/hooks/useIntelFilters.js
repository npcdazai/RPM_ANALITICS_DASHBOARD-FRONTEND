import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { INTEL_PAGES_BY_KEY } from "../pages";
import {
  stickyDateDefault,
  stickyFamilyDefault,
  useStickyPersist,
  useStickyUrlMirror,
} from "@/hooks/useStickyFilters";

const FAMILY = "intel";

export function todayIST(off = 0) {
  return new Date(Date.now() + 330 * 60000 - off * 864e5).toISOString().slice(0, 10);
}

export const INTEL_PRESETS = [
  { key: "today", label: "Today" },
  { key: "yday", label: "Yesterday" },
  { key: "7", label: "Last 7 days" },
  { key: "30", label: "Last 30 days" },
  { key: "mtd", label: "This month" },
  { key: "all", label: "Since start" },
  { key: "custom", label: "Custom" },
];

export function detectIntelPreset(from, to, firstSignup) {
  const t = todayIST();
  if (from === t && to === t) return "today";
  const y = todayIST(1);
  if (from === y && to === y) return "yday";
  if (from === todayIST(6) && to === t) return "7";
  if (from === todayIST(29) && to === t) return "30";
  const mtdStart = t.slice(0, 8) + "01";
  if (from === mtdStart && to === t) return "mtd";
  const allStart = firstSignup ? firstSignup.slice(0, 10) : "2026-09-01";
  if (from === allStart && to === t) return "all";
  return "custom";
}

/** Days in the default range (the "Last 7 days" preset). */
export const DEFAULT_RANGE_DAYS = 7;

/** Start of the default range ending on `to` (YYYY-MM-DD): to − 6 days. */
export function defaultFrom(to) {
  const d = new Date(`${to}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return todayIST(DEFAULT_RANGE_DAYS - 1);
  d.setUTCDate(d.getUTCDate() - (DEFAULT_RANGE_DAYS - 1));
  return d.toISOString().slice(0, 10);
}

// `tab` = the sub-page of a tabbed sidebar page (TabbedPage), not a page filter.
const COMMON = new Set(["from", "to", "basis", "view", "channel", "lf", "tab"]);

/**
 * Resolve an intel preset key to a concrete range, without touching the URL.
 * Used to re-resolve a remembered preset against today, so a carried-over
 * "Last 7 days" stays rolling instead of freezing on the day it was picked.
 */
export function resolveIntelPreset(key, meta) {
  const t = todayIST();
  switch (key) {
    case "today": return { from: t, to: t };
    case "yday": { const y = todayIST(1); return { from: y, to: y }; }
    case "7": return { from: todayIST(6), to: t };
    case "30": return { from: todayIST(29), to: t };
    case "mtd": return { from: t.slice(0, 8) + "01", to: t };
    case "all": return { from: (meta?.first_signup || "2026-09-01").slice(0, 10), to: t };
    default: return null;
  }
}

/**
 * URL-backed filter state for the Lending Intelligence pages.
 *
 * Precedence: the URL, then this tab's sticky filters, then the page default
 * ("Last 7 days"). See lib/stickyFilters.js for what is remembered and why.
 */
export default function useIntelFilters(pageKey, meta) {
  const [params, setParams] = useSearchParams();
  const pageConfig = INTEL_PAGES_BY_KEY[pageKey];

  /* Pages that pin their own window (pageConfig.dateFixed) neither read nor
   * write the sticky range — carrying a range onto a page that ignores it,
   * and then back off it, would quietly rewrite the user's selection. */
  const dateFixed = Boolean(pageConfig?.dateFixed);

  const sticky = useMemo(() => {
    if (dateFixed) return null;
    const d = stickyDateDefault(FAMILY);
    if (!d) return null;
    // A preset this family knows re-resolves against today; anything else
    // (a custom range, or a preset only another family has) stays literal.
    return resolveIntelPreset(d.preset, meta) || { from: d.from, to: d.to };
  }, [dateFixed, meta]);

  const stickyFilters = useMemo(() => stickyFamilyDefault(FAMILY), []);

  // Default range = the "Last 7 days" preset (today − 6 … today, IST).
  const to = params.get("to") || sticky?.to || todayIST();
  const from = params.get("from") || sticky?.from || defaultFrom(to);
  const basis = params.get("basis") || stickyFilters.basis || "cohort";
  const view = params.get("view") || stickyFilters.view || "channel";
  const channel = params.get("channel") || stickyFilters.channel || "";
  const lf = params.get("lf") || stickyFilters.lf || "";

  const pageParams = useMemo(() => {
    const out = {};
    for (const [k, v] of params.entries()) {
      if (!COMMON.has(k) && v !== "") {
        out[k] = v;
      }
    }
    return out;
  }, [params]);

  const preset = useMemo(() => {
    return detectIntelPreset(from, to, meta?.first_signup);
  }, [from, to, meta]);

  /* Remember the range and the common filters for the next page. Page-specific
   * params (pageParams) are deliberately NOT remembered: they only mean
   * something on the page that declared them. */
  useStickyPersist(FAMILY, {
    presetKey: preset,
    from,
    to,
    filters: { basis, view, channel, lf },
    enabled: !dateFixed,
  });

  const update = useCallback(
    (patch) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v === undefined || v === null || v === "") {
              next.delete(k);
            } else {
              next.set(k, String(v));
            }
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setPreset = useCallback(
    (key) => {
      const range = resolveIntelPreset(key, meta);
      if (range) update(range);
    },
    [meta, update],
  );

  /* Keep the address shareable when the range came from the store, not the
   * link. Only fills params the URL lacks; never overwrites the link's own,
   * and stays out of the way entirely on a first visit (no stored range). */
  useStickyUrlMirror(
    setParams,
    useCallback(() => ({ from, to }), [from, to]),
    !dateFixed && sticky !== null,
  );

  const clearPageParams = useCallback(() => {
    const patch = {};
    for (const k of Object.keys(pageParams)) {
      patch[k] = null;
    }
    update(patch);
  }, [pageParams, update]);

  const apiParams = useMemo(
    () => ({
      date_from: from,
      date_to: to,
      basis,
      view,
      ...(channel ? { channel } : {}),
      ...(lf ? { lf } : {}),
      ...pageParams,
    }),
    [from, to, basis, view, channel, lf, pageParams],
  );

  return {
    from,
    to,
    dateFrom: from,
    dateTo: to,
    basis,
    view,
    channel,
    lf,
    preset,
    period: preset,
    pageParams,
    apiParams,
    isDateFixed: dateFixed,
    showBasis: Boolean(pageConfig?.showBasis),
    update,
    setFrom: (v) => update({ from: v }),
    setTo: (v) => update({ to: v }),
    setBasis: (v) => update({ basis: v }),
    setView: (v) => update({ view: v }),
    setChannel: (v) => update({ channel: v }),
    setLf: (v) => update({ lf: v }),
    setPreset,
    setPageParam: (k, v) => update({ [k]: v }),
    clearPageParams,
    clearChannel: () => update({ channel: "" }),
  };
}
