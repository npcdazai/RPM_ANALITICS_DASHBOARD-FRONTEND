import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { INTEL_PAGES_BY_KEY } from "../pages";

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
 * URL-backed filter state for the Lending Intelligence pages.
 */
export default function useIntelFilters(pageKey, meta) {
  const [params, setParams] = useSearchParams();
  const pageConfig = INTEL_PAGES_BY_KEY[pageKey];

  // Default range = the "Last 7 days" preset (today − 6 … today, IST).
  const to = params.get("to") || todayIST();
  const from = params.get("from") || defaultFrom(to);
  const basis = params.get("basis") || "cohort";
  const view = params.get("view") || "channel";
  const channel = params.get("channel") || "";
  const lf = params.get("lf") || "";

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
      const t = todayIST();
      if (key === "today") {
        update({ from: t, to: t });
      } else if (key === "yday") {
        const y = todayIST(1);
        update({ from: y, to: y });
      } else if (key === "7") {
        update({ from: todayIST(6), to: t });
      } else if (key === "30") {
        update({ from: todayIST(29), to: t });
      } else if (key === "mtd") {
        update({ from: t.slice(0, 8) + "01", to: t });
      } else if (key === "all") {
        update({
          from: (meta?.first_signup || "2026-09-01").slice(0, 10),
          to: t,
        });
      }
    },
    [meta, update],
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
    isDateFixed: Boolean(pageConfig?.dateFixed),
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
