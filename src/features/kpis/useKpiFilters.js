import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  stickyDateDefault,
  stickyFamilyDefault,
  useStickyPersist,
  useStickyUrlMirror,
} from "@/hooks/useStickyFilters";

const FAMILY = "kpi";

/*
 * Global filters for the KPI explorer, kept in the URL so they survive
 * reloads, are shareable, and persist across Overview -> KPI -> drill-down
 * (every link carries `search`).
 *
 *   ?range=7d|30d|90d|ytd|custom  &from=YYYY-MM-DD&to=YYYY-MM-DD (custom only)
 *   ?date_from=…&date_to=…  (same as range=custom&from=…&to=…; used by the
 *                            Overview card links)
 *   &region=…  &segment=New customer|Repeat customer  &channel=…
 *
 * Presets resolve at render time, so a tab left open overnight still means
 * "the last 30 days ending today". Dates are LOCAL (IST) dates.
 */
const pad = (n) => String(n).padStart(2, "0");
export const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
};

export const RANGE_PRESETS = [
  { key: "7d", label: "7D", title: "Last 7 days", resolve: () => ({ from: daysAgo(6), to: daysAgo(0) }) },
  { key: "30d", label: "30D", title: "Last 30 days", resolve: () => ({ from: daysAgo(29), to: daysAgo(0) }) },
  { key: "90d", label: "90D", title: "Last 90 days", resolve: () => ({ from: daysAgo(89), to: daysAgo(0) }) },
  {
    key: "ytd", label: "YTD", title: "Year to date",
    resolve: () => ({ from: `${new Date().getFullYear()}-01-01`, to: daysAgo(0) }),
  },
];
const DEFAULT_RANGE = "30d";
const FILTER_KEYS = ["region", "segment", "channel"];

export default function useKpiFilters() {
  const [params, setParams] = useSearchParams();

  /* This tab's last range, in KPI vocabulary. `preset` is a RANGE_PRESETS key
   * when this family has an equivalent (so it re-resolves against today),
   * otherwise null and the literal dates are used as a custom range. */
  const sticky = useMemo(() => stickyDateDefault(FAMILY), []);
  const stickyFilters = useMemo(() => stickyFamilyDefault(FAMILY), []);

  const customFrom = params.get("from") || params.get("date_from");
  const customTo = params.get("to") || params.get("date_to");
  const range =
    params.get("range") ||
    (customFrom || customTo ? "custom" : sticky?.preset || (sticky ? "custom" : DEFAULT_RANGE));

  const { from, to } = useMemo(() => {
    const preset = RANGE_PRESETS.find((p) => p.key === range);
    if (preset) return preset.resolve();
    const today = daysAgo(0);
    return {
      from: customFrom || sticky?.from || daysAgo(29),
      to: customTo || sticky?.to || today,
    };
  }, [range, customFrom, customTo, sticky]);

  const region = params.get("region") || stickyFilters.region || "";
  const segment = params.get("segment") || stickyFilters.segment || "";
  const channel = params.get("channel") || stickyFilters.channel || "";

  /* Remember the range and filters for whatever page comes next. */
  useStickyPersist(FAMILY, {
    presetKey: range,
    from,
    to,
    filters: { region, segment, channel },
  });

  const patch = useCallback(
    (changes) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([k, v]) => {
            if (v === undefined) return;
            if (v === "" || v === null || (k === "range" && v === DEFAULT_RANGE)) next.delete(k);
            else next.set(k, v);
          });
          if (changes.range) {   // one spelling of the dates at a time
            next.delete("date_from");
            next.delete("date_to");
          }
          if (changes.range && changes.range !== "custom") {
            next.delete("from");
            next.delete("to");
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  /* Keep the address shareable when the range came from the store. */
  useStickyUrlMirror(
    setParams,
    useCallback(
      () => {
        // The default range is the one spelling `patch` strips from the URL;
        // mirroring it back would re-add the noise on every mount.
        if (range === DEFAULT_RANGE) return null;
        return range === "custom" ? { range, from, to } : { range };
      },
      [range, from, to],
    ),
    sticky !== null,
  );

  const setRange = useCallback((key) => patch({ range: key }), [patch]);
  const setCustom = useCallback(
    (f, t) => patch({ range: "custom", from: f, to: t }),
    [patch],
  );
  const setFilter = useCallback((k, v) => patch({ [k]: v }), [patch]);
  const clearFilters = useCallback(
    () => patch(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""]))),
    [patch],
  );

  /* Query string to carry on every in-app link (filters only, no page state). */
  const search = useMemo(() => {
    const keep = new URLSearchParams();
    ["range", "from", "to", "date_from", "date_to", ...FILTER_KEYS].forEach((k) => {
      const v = params.get(k);
      if (v) keep.set(k, v);
    });
    const s = keep.toString();
    return s ? `?${s}` : "";
  }, [params]);

  /* Params for the API (axios drops empty values). */
  const apiParams = useMemo(
    () => ({
      date_from: from,
      date_to: to,
      region: region || undefined,
      segment: segment || undefined,
      channel: channel || undefined,
    }),
    [from, to, region, segment, channel],
  );

  const activeFilters = FILTER_KEYS.filter((k) => params.get(k)).map((k) => ({ key: k, value: params.get(k) }));

  return {
    range, from, to, region, segment, channel,
    setRange, setCustom, setFilter, clearFilters,
    search, apiParams, activeFilters,
  };
}
