import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  PERIOD_PRESETS,
  DEFAULT_PERIOD_KEY,
  detectPreset,
} from "@/constants/filters";

/*
 * Single source of truth for the page-level filter bar.
 *
 * State lives in the URL (?from=&to=&channel=&lender=) so a filtered view
 * survives reload, is shareable, and does not force every page to re-declare
 * its own useState block. Pages that only care about dates can ignore the
 * channel/lender fields.
 */
export default function useGlobalFilters(defaults = {}) {
  const [params, setParams] = useSearchParams();

  const initial = useMemo(() => {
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
  }, [defaults]);

  const dateFrom = params.get("from") || initial.dateFrom;
  const dateTo = params.get("to") || initial.dateTo;
  const channel = params.get("channel") || initial.channel;
  const lender = params.get("lender") || initial.lender;
  const basis = params.get("basis") || initial.basis;
  const period = detectPreset(dateFrom, dateTo);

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

  const reset = useCallback(() => {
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
