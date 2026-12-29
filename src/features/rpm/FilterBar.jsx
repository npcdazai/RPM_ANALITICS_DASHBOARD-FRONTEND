import { Calendar, RotateCcw } from "lucide-react";
import { CUSTOM, PRESETS, resolveFilterSupport, today } from "@/features/rpm/filters";
import { useRpmChannelOptions, useRpmFilterSupportMap, useRpmFilters } from "@/features/rpm/api";
import MultiSelect from "@/features/rpm/components/MultiSelect";
import { mergeSupportMaps } from "@/features/rpm/filterSupport";

/* The ONE control strip every RapidMoney page shares (24-Dec-2026).
 *
 * Dates (presets + From/To), Lender (multi) and Channel (multi, groups
 * first). State comes from useRpmFilter (URL + localStorage), so it carries
 * from page to page.
 *
 * From and To stay on screen rather than hiding behind a "Custom" button:
 * the dates are the filter, and a page that will not tell you which days it
 * is showing until you click something is a page you cannot trust at a
 * glance. Picking a preset fills them in; typing in them switches the label
 * to Custom, so the highlighted preset never contradicts the inputs.
 *
 * Where the page's endpoints do not honour Lender or Channel the control is
 * shown DISABLED with the reason as a tooltip -- never silently ignored.
 *
 * Props
 *   f           return value of useRpmFilter() (preferred)
 *   dates       false hides the date controls (pages with their own period picker);
 *               a string shows them disabled with that tooltip
 *   support     {lender, channel}: true | false | "why not" (the page's own knowledge)
 *   endpoints   /rpm/... paths the page calls (looked up in /rpm/meta/filter-support)
 *   responses   response bodies (their `filters_applied` overrides)
 *   maxDate     latest pickable date (default today; null = no limit, e.g.
 *               Collections MIS, whose dates are EMI due dates and run ahead)
 *
 * Older call sites passing range/setRange/lender/setLender/... still work.
 */
export function RpmFilterBar(props) {
  const {
    f, dates = true, support = {}, endpoints = [], responses = [], extra = null,
  } = props;
  const maxDate = props.maxDate === undefined ? today() : props.maxDate || undefined;

  // Legacy props -> the same shape as useRpmFilter().
  const st = f || {
    range: props.range,
    selectPreset: props.selectPreset,
    setCustomRange: props.setCustomRange,
    setRange: props.setRange,
    reset: props.reset,
    lenders: props.lender ? String(props.lender).split(",").filter(Boolean) : [],
    setLenders: props.setLender,
    channels: props.channel ? String(props.channel).split(",").filter(Boolean) : [],
    setChannels: props.setChannel,
  };
  const legacyDeclared = f ? {} : {
    lender: props.showLender === false || !props.setLender ? false : undefined,
    channel: props.showChannel === false || !props.setChannel ? false : undefined,
  };

  const range = st.range || { label: CUSTOM, from: null, to: null };
  const pick = st.selectPreset || ((label) => {
    const hit = PRESETS.find((p) => p[0] === label);
    const r = hit && hit[1] ? hit[1]() : null;
    st.setRange?.(r ? { label, ...r } : { ...range, label: CUSTOM });
  });
  const setCustom = st.setCustomRange
    || ((from, to) => st.setRange?.({ label: CUSTOM, from: from || null, to: to || null }));

  const lendersQ = useRpmFilters();
  const channelsQ = useRpmChannelOptions();
  const supportQ = useRpmFilterSupportMap();

  const sup = resolveFilterSupport({
    declared: { ...legacyDeclared, ...support },
    endpoints,
    metaMap: mergeSupportMaps(supportQ.data),
    responses,
  });

  const lenderOptions = (props.lenders?.length ? props.lenders : lendersQ.data?.lenders || [])
    .map((l) => ({ value: String(l), label: String(l), kind: "lender" }));
  const channelOptions = channelsQ.data || [];

  const box = "flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm";
  const input = "text-sm font-semibold text-gray-800 bg-transparent focus:outline-none";
  const datesOff = typeof dates === "string";

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="rpm-filter-bar" data-filter-bar="">
      {dates !== false && (
        <>
          <div className={`${box} ${datesOff ? "opacity-50" : ""}`} title={datesOff ? dates : undefined}>
            <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
            <span className="text-xs text-gray-500">From</span>
            <input type="date" aria-label="From date" className={input} disabled={datesOff}
                   value={range.from || ""} max={range.to || maxDate}
                   onChange={(e) => setCustom(e.target.value, range.to)} />
          </div>

          <div className={`${box} ${datesOff ? "opacity-50" : ""}`} title={datesOff ? dates : undefined}>
            <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
            <span className="text-xs text-gray-500">To</span>
            <input type="date" aria-label="To date" className={input} disabled={datesOff}
                   value={range.to || ""} min={range.from || undefined} max={maxDate}
                   onChange={(e) => setCustom(range.from, e.target.value)} />
          </div>

          {PRESETS.map(([label]) => (
            <button
              key={label}
              type="button"
              disabled={datesOff}
              title={datesOff ? dates : undefined}
              onClick={() => pick(label)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                range.label === label
                  ? "bg-primary-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </>
      )}

      <MultiSelect
        label="Lender"
        allLabel="All lenders"
        testId="rpm-filter-lender"
        options={lenderOptions}
        value={st.lenders || []}
        onChange={(v) => st.setLenders?.(v)}
        disabled={!sup.lender.enabled || !st.setLenders}
        disabledNote={sup.lender.note || "This page is not lender-filtered."}
        hint={sup.lender.enabled ? sup.lender.note : ""}
      />

      {/* Channel = who sourced the lead (utm source / channel partner), or a
          channel group (Acquire → Channels → Channel groups). */}
      <MultiSelect
        label="Channel"
        allLabel="All channels"
        testId="rpm-filter-channel"
        options={channelOptions}
        value={st.channels || []}
        onChange={(v) => st.setChannels?.(v)}
        disabled={!sup.channel.enabled || !st.setChannels}
        disabledNote={sup.channel.note || "This page is not channel-filtered."}
        hint={sup.channel.enabled ? sup.channel.note : ""}
        groupHeading="Channel groups"
        itemHeading="Channels"
      />

      {extra}

      {st.reset && (
        <button
          type="button"
          onClick={st.reset}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 border border-red-200 bg-white hover:bg-red-50 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      )}
    </div>
  );
}
