import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

/**
 * Compact multi-select dropdown for the shared filter bar.
 *
 * options: [{value, label, kind?, n?, members?}] -- `kind: "group"` rows are
 * listed first under their own heading (channel groups). `n` is a count shown
 * on the right. Empty selection = "all".
 *
 * disabled + disabledNote: the control stays visible, greyed, with the reason
 * as a tooltip -- a page never silently ignores a filter.
 */
export default function MultiSelect({
  label, allLabel, options = [], value = [], onChange, disabled = false, disabledNote = "",
  hint = "", testId, groupHeading = "Groups", itemHeading = "",
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selected = useMemo(() => new Set(value), [value]);
  const byValue = useMemo(() => Object.fromEntries(options.map((o) => [o.value, o])), [options]);
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? options.filter((o) => `${o.label} ${o.value} ${(o.members || []).join(" ")}`.toLowerCase().includes(needle))
    : options;
  const groups = shown.filter((o) => o.kind === "group");
  const items = shown.filter((o) => o.kind !== "group");

  const toggle = (v) => {
    const next = selected.has(v) ? value.filter((x) => x !== v) : [...value, v];
    onChange(next);
  };

  const summary = !value.length
    ? allLabel
    : value.length === 1
      ? (byValue[value[0]]?.label || value[0].replace(/^group:/, ""))
      : `${value.length} ${label.toLowerCase()}s`;

  const fmtN = (n) => (n === null || n === undefined ? "" : Number(n).toLocaleString("en-IN"));

  const row = (o) => (
    <li key={o.value}>
      <button type="button" role="option" aria-selected={selected.has(o.value)}
        onClick={() => toggle(o.value)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-primary-50">
        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
          selected.has(o.value) ? "bg-primary-600 border-primary-600 text-white" : "border-gray-300 bg-white"}`}>
          {selected.has(o.value) && <Check className="w-3 h-3" />}
        </span>
        <span className="flex-1 truncate" title={o.members?.length ? `${o.label}: ${o.members.join(", ")}` : o.label}>
          {o.label}
          {o.kind === "group" && o.members?.length ? (
            <span className="ml-1 text-xs text-gray-400">({o.members.length} channels)</span>
          ) : null}
        </span>
        <span className="text-xs text-gray-400 tabular-nums">{fmtN(o.n)}</span>
      </button>
    </li>
  );

  return (
    <div className="relative" ref={ref} data-testid={testId}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-disabled={disabled}
        title={disabled ? disabledNote : hint || undefined}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium shadow-sm ${
          disabled
            ? "border-dashed border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed"
            : value.length
              ? "border-primary-300 bg-primary-50 text-primary-800"
              : "border-gray-200 bg-white text-gray-700"}`}
      >
        <span className="text-xs text-gray-500">{label}</span>
        <span className="max-w-[14rem] truncate font-semibold">{summary}</span>
        {hint && !disabled && <span className="text-amber-500" aria-hidden="true">*</span>}
        <ChevronDown className="w-3.5 h-3.5 opacity-60" />
      </button>
      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-72 rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2">
            <Search className="w-3.5 h-3.5 text-gray-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search"
              aria-label={`Search ${label}`}
              className="flex-1 text-sm focus:outline-none" />
            {value.length > 0 && (
              <button type="button" onClick={() => onChange([])}
                className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline">
                <X className="w-3 h-3" />Clear
              </button>
            )}
          </div>
          <ul role="listbox" aria-multiselectable="true" className="max-h-80 overflow-y-auto py-1">
            {groups.length > 0 && (
              <li className="px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-primary-700">{groupHeading}</li>
            )}
            {groups.map(row)}
            {groups.length > 0 && items.length > 0 && (
              <li className="px-3 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-gray-500">{itemHeading || label}</li>
            )}
            {items.map(row)}
            {!shown.length && <li className="px-3 py-2 text-sm text-gray-400">No match</li>}
          </ul>
          {hint && <p className="border-t border-gray-100 px-3 py-2 text-xs text-amber-700">{hint}</p>}
        </div>
      )}
    </div>
  );
}
