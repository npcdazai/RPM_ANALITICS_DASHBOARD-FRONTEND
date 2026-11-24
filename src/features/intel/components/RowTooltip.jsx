import { ind } from "../lib/intelFormat";

/** Floating hover card for rows that carry `_tip` (portal tipHtml, intel.html:462). */
export default function RowTooltip({ tip, x, y, filters }) {
  if (!tip) return null;
  const items = tip.items || [];
  const max = Math.max(1, ...items.map((i) => i.n || 0));
  const w = 320;
  const left = Math.min(x + 14, window.innerWidth - w - 8);
  const top = y + 14 + 40 + items.length * 22 > window.innerHeight ? Math.max(8, y - 60 - items.length * 22) : y + 14;
  return (
    <div
      className="fixed z-50 pointer-events-none bg-white rounded-xl shadow-lg border border-primary-100 p-3 text-xs"
      style={{ left, top, width: w }}
    >
      <p className="font-semibold text-gray-800">{tip.title}</p>
      {filters && <p className="text-[10px] text-gray-400 mb-2">{filters}</p>}
      <div className="space-y-1">
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_70px_44px_44px] items-center gap-2">
            <span className="truncate text-gray-700" title={it.label}>{it.label}</span>
            <span className="h-1.5 rounded bg-gray-100 overflow-hidden">
              <i className="block h-full bg-primary-500" style={{ width: `${(100 * (it.n || 0)) / max}%` }} />
            </span>
            <span className="text-right font-medium text-gray-800">{ind(it.n)}</span>
            <span className="text-right text-gray-500">{ind(it.pct, 1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
