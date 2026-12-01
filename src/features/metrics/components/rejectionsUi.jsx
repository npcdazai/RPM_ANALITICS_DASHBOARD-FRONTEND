import { ChevronRight } from "lucide-react";
import { formatIndian, formatNumber, fmtPct } from "@/lib/format";
import { CAT, CATS } from "./rejectionsShared";

// Components shared by the Rejection Analysis overview and its reason deep-dive.
// ── small building blocks ────────────────────────────────────────────────────
export function Swatch({ color }) {
  return <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color }} aria-hidden="true" />;
}

export function Empty({ text = "No rejections for these filters" }) {
  return <div className="py-12 text-center text-sm text-gray-400">{text}</div>;
}

/** Horizontal bar list: readable for long labels, one colour per list.
 *  `onItemClick(item)` makes every row a button that opens a drill-down. */
export function BarList({ items, color, valueLabel = (it) => formatIndian(it.n), sub, onItemClick }) {
  if (!items.length) return <Empty />;
  const max = Math.max(1, ...items.map((i) => i.n));
  const body = (it) => (
    <>
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <span className="flex items-center gap-2 min-w-0 text-sm text-gray-700">
          {it.color && <Swatch color={it.color} />}
          <span className={`truncate ${onItemClick ? "group-hover:text-primary-700 group-hover:underline underline-offset-2" : ""}`}>{it.label}</span>
        </span>
        <span className="text-sm font-semibold text-gray-900 tabular-nums whitespace-nowrap flex items-center">
          {valueLabel(it)}
          {it.pct != null && <span className="ml-1.5 text-xs font-normal text-gray-500">{fmtPct(it.pct)}</span>}
          {onItemClick && <ChevronRight className="w-4 h-4 ml-1 text-gray-300 group-hover:text-primary-600" aria-hidden="true" />}
        </span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.max((it.n / max) * 100, 1.5)}%`, background: it.color || color }} />
      </div>
      {sub && <div className="mt-1 text-[11px] text-gray-500">{sub(it)}</div>}
    </>
  );
  return (
    <ul className={onItemClick ? "space-y-1 pt-1" : "space-y-3 pt-1"}>
      {items.map((it) => (
        <li key={it.key ?? it.label} title={it.title ?? it.label}>
          {onItemClick ? (
            <button type="button" onClick={() => onItemClick(it)}
              className="group w-full text-left rounded-lg px-2 py-1.5 -mx-2 hover:bg-primary-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
              {body(it)}
            </button>
          ) : body(it)}
        </li>
      ))}
    </ul>
  );
}

/** 100 % bar of the category mix for one row (tables). */
export function MixBar({ row }) {
  const total = CATS.reduce((s, c) => s + (row[c.key] || 0), 0);
  if (!total) return <span className="text-gray-400">—</span>;
  return (
    <div className="flex h-2.5 w-36 rounded-full overflow-hidden bg-gray-100 gap-px"
      title={CATS.filter((c) => row[c.key]).map((c) => `${c.short}: ${formatNumber(row[c.key])}`).join(" · ")}>
      {CATS.map((c) => row[c.key] ? (
        <span key={c.key} style={{ width: `${(row[c.key] / total) * 100}%`, background: c.color }} />
      ) : null)}
    </div>
  );
}

export function Legend4({ keys = CATS.map((c) => c.key) }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-600">
      {keys.map((k) => (
        <span key={k} className="flex items-center gap-1.5"><Swatch color={CAT[k].color} />{CAT[k].short}</span>
      ))}
    </div>
  );
}

/** `onRowClick(row)` makes rows keyboard-accessible buttons (drill-down). */
export function Table({ columns, rows, maxHeight = 440, empty = "No rows", footer, onRowClick }) {
  if (!rows.length) return <div className="card"><Empty text={empty} /></div>;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-auto" style={{ maxHeight }}>
        <table className="w-full">
          <thead className="sticky top-0 z-10">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`table-header ${c.num ? "text-right" : ""}`} title={c.help}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r, i) => {
              const click = onRowClick && !r._noClick ? {
                role: "button", tabIndex: 0, onClick: () => onRowClick(r),
                onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRowClick(r); } },
              } : {};
              return (
                <tr key={r._key ?? i} {...click}
                  className={`transition-colors ${click.onClick
                    ? "cursor-pointer hover:bg-primary-50/60 focus:outline-none focus-visible:bg-primary-50"
                    : "hover:bg-gray-50/60"}`}>
                  {columns.map((c) => (
                    <td key={c.key} className={`table-cell ${c.num ? "text-right tabular-nums" : ""}`} style={c.style?.(r)}>
                      {c.render ? c.render(r[c.key], r) : r[c.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer && <div className="px-4 py-2.5 text-[11px] text-gray-500 border-t border-gray-100">{footer}</div>}
    </div>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-xl bg-gray-100 p-1" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} title={o.help}
          onClick={() => onChange(o.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            value === o.value ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
