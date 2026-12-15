import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PERIOD_PRESETS, detectPreset } from "@/constants/filters";
import {
  fromCanonPreset,
  readDateRange,
  readFamily,
  toCanonPreset,
  writeDateRange,
  writeFamily,
} from "@/lib/stickyFilters";

/*
 * React glue over lib/stickyFilters. See that file for what sticks and why.
 *
 * ORDER OF PRECEDENCE, highest first:
 *   1. the URL           — a shared or bookmarked link always wins
 *   2. the sticky store  — what this tab last had
 *   3. the page default  — "last 7 days", "today", whatever the page declares
 *
 * The sticky value is read SYNCHRONOUSLY and handed back as the page's
 * default, rather than being written into the URL from an effect. Hydrating
 * from an effect would render once with the page default, fire a query for it,
 * then re-render and fire a second query for the sticky range — a visible flash
 * and a wasted round trip on every navigation. Reading it as the default means
 * the very first render is already correct.
 */

/**
 * The remembered range expressed in one family's own vocabulary, or null when
 * nothing is stored.
 *
 * `preset` is the family's own preset key when it has an equivalent, else null
 * — in which case the caller should treat `from`/`to` as a custom range. A
 * preset is preferred because it re-resolves against today: carrying the
 * literal dates of "Last 7 days" would silently freeze the window.
 */
export function stickyDateDefault(family) {
  const stored = readDateRange();
  if (!stored) return null;
  return {
    preset: fromCanonPreset(family, stored.preset),
    from: stored.from,
    to: stored.to,
  };
}

/** The remembered non-date filters for a family (`{}` when there are none). */
export function stickyFamilyDefault(family) {
  return readFamily(family);
}

/**
 * Persist the live filter state back to the store.
 *
 * @param family      "global" | "intel" | "kpi"
 * @param presetKey   the family's own active preset key ("7", "30d", "last7"…)
 * @param from,to     the resolved range, always concrete dates
 * @param filters     the family's non-date filters, e.g. {channel, lender}
 * @param enabled     pass false while a page is still resolving its own
 *                    defaults (e.g. intel waiting on /meta), so a transient
 *                    value is not written as if the user had chosen it
 */
export function useStickyPersist(family, { presetKey, from, to, filters, enabled = true }) {
  /* Object identity changes every render, so persist on the serialised value
   * rather than on the object — otherwise this effect runs on every render. */
  const filterKey = useMemo(() => JSON.stringify(filters || {}), [filters]);

  useEffect(() => {
    if (!enabled) return;
    if (from && to) {
      writeDateRange({ preset: toCanonPreset(family, presetKey), from, to });
    }
    writeFamily(family, JSON.parse(filterKey));
  }, [family, presetKey, from, to, filterKey, enabled]);
}

/**
 * Mirror the effective filters into the URL once per mount, so a page reached
 * with a carried-over range still has a shareable address.
 *
 * This only fills in params the URL is MISSING — it never overwrites what is
 * already there, so a link's own values survive. It runs once per route mount:
 * re-running it would fight the user every time they clear a filter back to its
 * default, putting the value straight back.
 *
 * @param setParams  the setter from useSearchParams
 * @param missing    () => object | null — the params to add, or null for none
 */
export function useStickyUrlMirror(setParams, missing, enabled = true) {
  const done = useRef(false);
  const latest = useRef(missing);
  latest.current = missing;

  useEffect(() => {
    if (!enabled || done.current) return;
    const patch = latest.current?.();
    done.current = true;
    if (!patch || Object.keys(patch).length === 0) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v !== undefined && v !== null && v !== "" && !next.has(k)) next.set(k, String(v));
        }
        return next;
      },
      { replace: true },
    );
  }, [setParams, enabled]);
}

/* ── drop-in for pages with a plain local date picker ────────────────────── */

/**
 * A [from, to] pair that remembers itself across pages, for the pages that
 * hold their dates in local state instead of the URL (Overview, Funnel,
 * Campaign, Disbursements, Fees, Rejections, Repayments).
 *
 * Drop-in for the `useState(todayStr)` pair it replaces:
 *
 *     const { dateFrom, dateTo, setDateFrom, setDateTo } =
 *       useStickyDateRange(todayStr, todayStr);
 *
 * `seedFrom`/`seedTo` stay the page's default for a tab that has no stored
 * range yet. They are read once, on mount, exactly like useState's initial
 * value — later changes to them are ignored.
 *
 * The range is stored under the shared "global" family, which is what makes it
 * the SAME range the intel and KPI bars show.
 *
 * `accept` is for pages that cannot render an arbitrary range. The fee,
 * disbursement and repayment pages do not query by date at all: they pick a
 * fixed bucket out of an already-fetched payload (`today_cnt`, `last_7_amt`,
 * …) and silently fall back to MTD for anything that is not one of their five
 * presets. Handing such a page a custom range would leave the picker showing
 * one window while the numbers below showed another. Passing `accept` makes it
 * ignore a stored range it cannot honour and open on its own default instead.
 * Writing is never restricted — a preset picked on those pages still travels
 * outward to the rest of the app.
 */
export function useStickyDateRange(seedFrom, seedTo, { enabled = true, accept } = {}) {
  const [range, setRange] = useState(() => {
    if (!enabled) return { from: seedFrom, to: seedTo };
    const stored = stickyDateDefault("global");
    if (!stored) return { from: seedFrom, to: seedTo };
    if (accept && !accept.includes(stored.preset)) return { from: seedFrom, to: seedTo };
    /* A remembered preset re-resolves against today, so a carried-over
     * "Last 7 days" is still rolling rather than frozen on the day it was
     * picked. Anything this family cannot resolve stays as literal dates. */
    const preset = stored.preset
      ? PERIOD_PRESETS.find((p) => p.key === stored.preset)
      : null;
    const resolved = preset?.resolve ? preset.resolve() : null;
    return {
      from: resolved?.dateFrom ?? stored.from,
      to: resolved?.dateTo ?? stored.to,
    };
  });

  useStickyPersist("global", {
    presetKey: detectPreset(range.from, range.to),
    from: range.from,
    to: range.to,
    filters: {},
    enabled,
  });

  const setDateFrom = useCallback(
    (v) => setRange((r) => (r.from === v ? r : { ...r, from: v })),
    [],
  );
  const setDateTo = useCallback(
    (v) => setRange((r) => (r.to === v ? r : { ...r, to: v })),
    [],
  );
  const setDateRange = useCallback(
    (from, to) => setRange((r) => (r.from === from && r.to === to ? r : { from, to })),
    [],
  );

  return {
    dateFrom: range.from,
    dateTo: range.to,
    setDateFrom,
    setDateTo,
    setDateRange,
  };
}
