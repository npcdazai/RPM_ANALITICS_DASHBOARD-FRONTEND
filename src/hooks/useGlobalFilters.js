import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  PERIOD_PRESETS,
  DEFAULT_PERIOD_KEY,
  detectPreset,
} from "@/constants/filters";
import { clearStickyFilters } from "@/lib/stickyFilters";
import {
  stickyDateDefault,
  stickyFamilyDefault,
  useStickyPersist,
  useStickyUrlMirror,
} from "./useStickyFilters";

const FAMILY = "global";

/*
 * Single source of truth for the page-level filter bar.
 *
 * State lives in the URL (?from=&to=&channel=&lender=) so a filtered view
 * survives reload, is shareable, and does not force every page to re-declare
 * its own useState block. Pages that only care about dates can ignore the
 * channel/lender fields.
 *
 * Anything the URL does not carry falls back to this tab's sticky filters
 * (hooks/useStickyFilters), and only then to the page defaults — so walking
 * between pages keeps the range you picked, while a shared link still shows
 * its author's view.
 */

/** The page's own defaults, before the URL or the sticky store get a say. */
function pageDefaults(defaults) {
  const preset =
    PERIOD_PRESETS.find((p) => p.key === DEFAULT_PERIOD_KEY) ??
    PERIOD_PRESETS[0];
  const { dateFrom, dateTo } = preset.resolve
    ? preset.resolve()
    : { dateFrom: "", dateTo: "" };
  return {
    dateFrom,
    dateTo,
    channel: "all",
    lender: "all",
    basis: "cohort",
    ...defaults,
  };
}

export default function useGlobalFilters(defaults = {}) {
  const [params, setParams] = useSearchParams();

  /* Did this tab carry a range in? Drives the URL mirror below: a first visit
   * sitting on the page default should leave the address clean. */
  const carried = useMemo(() => stickyDateDefault(FAMILY) !== null, []);

  const initial = useMemo(() => {
    const base = pageDefaults(defaults);

    /* Sticky dates. A remembered PRESET is re-resolved against today rather
     * than reused as literal dates, so "Last 7 days" stays a rolling window
     * in a tab left open overnight. */
    const stickyDate = stickyDateDefault(FAMILY);
    if (stickyDate) {
      const preset = stickyDate.preset
        ? PERIOD_PRESETS.find((p) => p.key === stickyDate.preset)
        : null;
      const resolved = preset?.resolve ? preset.resolve() : null;
      base.dateFrom = resolved?.dateFrom ?? stickyDate.from;
      base.dateTo = resolved?.dateTo ?? stickyDate.to;
    }

    /* Sticky channel/lender/basis. An explicit `defaults` argument from the
     * calling page is a deliberate choice and still outranks the store. */
    const stickyFilters = stickyFamilyDefault(FAMILY);
    for (const k of ["channel", "lender", "basis"]) {
      if (stickyFilters[k] && !(k in defaults)) base[k] = stickyFilters[k];
    }
    return base;
  }, [defaults]);

  const dateFrom = params.get("from") || initial.dateFrom;
  const dateTo = params.get("to") || initial.dateTo;
  const channel = params.get("channel") || initial.channel;
  const lender = params.get("lender") || initial.lender;
  const basis = params.get("basis") || initial.basis;
  const period = detectPreset(dateFrom, dateTo);

  /* Remember what is on screen for the next page. `period` is the detected
   * preset, so picking dates by hand is stored as "custom" and carried as
   * literal dates. */
  useStickyPersist(FAMILY, {
    presetKey: period,
    from: dateFrom,
    to: dateTo,
    filters: { channel, lender, basis },
  });

  /* Put a carried-over range in the URL so the page stays shareable. Skipped
   * on a first visit, where the dates are just the page default and writing
   * them would only lengthen every link. */
  useStickyUrlMirror(
    setParams,
    useCallback(() => ({ from: dateFrom, to: dateTo }), [dateFrom, dateTo]),
    carried,
  );

  /* Only the fields that differ from the initial defaults are written to the
   * URL; this keeps shared links short and lets the default change later
   * without invalidating old bookmarks. */
  const update = useCallback(
    (patch) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const apply = (key, value, dflt) => {
            if (value === undefined) return;
            if (value === "" || value === dflt) next.delete(key);
            else next.set(key, value);
          };
          apply("from", patch.dateFrom, initial.dateFrom);
          apply("to", patch.dateTo, initial.dateTo);
          apply("channel", patch.channel, initial.channel);
          apply("lender", patch.lender, initial.lender);
          apply("basis", patch.basis, initial.basis);
          return next;
        },
        { replace: true },
      );
    },
    [setParams, initial],
  );

  const setPreset = useCallback(
    (key) => {
      const preset = PERIOD_PRESETS.find((p) => p.key === key);
      if (!preset || !preset.resolve) return;
      update(preset.resolve());
    },
    [update],
  );

  /* Reset clears the sticky store too. Without that, clearing the URL would
   * just re-read the same remembered values and look like nothing happened. */
  const reset = useCallback(() => {
    clearStickyFilters();
    setParams({}, { replace: true });
  }, [setParams]);

  return {
    dateFrom,
    dateTo,
    channel,
    lender,
    basis,
    period,
    setDateFrom: (v) => update({ dateFrom: v }),
    setDateTo: (v) => update({ dateTo: v }),
    setChannel: (v) => update({ channel: v }),
    setLender: (v) => update({ lender: v }),
    setBasis: (v) => update({ basis: v }),
    setPreset,
    update,
    reset,
  };
}
