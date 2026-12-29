import { pct } from "@/features/rpm/lib/campaigns";

const TINT = { bad: "211,47,47", good: "37,138,32", wait: "125,196,0", flat: "110,118,122" };

/** Count with its share of the row underneath, shaded by that share. */
export function shareColumn(key, label, tone = "wait", base = "users") {
  const cell = (r) => {
    const v = Number(r[key]) || 0;
    const p = pct(v, r[base]);
    if (!v) return <span className="text-gray-300">·</span>;
    return (
      <span className="inline-block rounded px-1.5 py-0.5 text-right leading-tight"
        style={{ background: `rgba(${TINT[tone]},${Math.min((p || 0) / 100, 0.4).toFixed(2)})` }}>
        {v.toLocaleString("en-IN")}
        {p !== null && <span className="block text-[11px] font-normal text-gray-500">{p.toFixed(1)}%</span>}
      </span>
    );
  };
  return { key, label, fmt: "int", render: cell, renderTotal: cell };
}

export function RangeNote({ clamped, filter }) {
  if (!clamped) return null;
  return (
    <p className="text-xs text-amber-700" role="status">
      This page covers up to 31 days, so it is showing {filter.dateFrom} to {filter.dateTo}.
    </p>
  );
}
