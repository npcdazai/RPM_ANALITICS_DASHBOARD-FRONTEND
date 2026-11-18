export default function ProductCard({
  heading, title, value, subtitle, subtitle2, subtitle3, subtitle4, subtitle5,
  bgColor, iconColor, icon: Icon, loading = false,
}) {
  // Mostly-white surface with a soft tint of the card's colour drifting into
  // the bottom-right, plus a faint accent glow — derived from the two colours
  // each caller already passes, so no page needs new props.
  const surface = `linear-gradient(155deg,
      #ffffff 0%,
      color-mix(in srgb, ${bgColor} 35%, white) 60%,
      color-mix(in srgb, ${bgColor} 70%, white) 100%)`;

  return (
    <div
      className="group rounded-2xl p-4 h-full relative overflow-hidden cursor-default min-h-[170px] flex flex-col border border-black/[0.04] shadow-[0_2px_10px_-4px_rgba(15,23,42,0.12)] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_14px_30px_-12px_rgba(15,23,42,0.28)]"
      style={{ background: surface }}
    >
      {/* Oversized faint icon in the corner — depth + a little motion on hover. */}
      <Icon
        aria-hidden="true"
        className="pointer-events-none absolute -right-5 -bottom-5 w-28 h-28 opacity-[0.05] transition-transform duration-500 ease-out group-hover:scale-110 group-hover:-rotate-6"
        style={{ color: iconColor }}
      />

      {/* Icon badge, with the heading sitting directly beneath it. */}
      <div className="relative flex items-start justify-between gap-2">
        <div>
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center ring-1 ring-white/50 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${iconColor} 88%, white) 0%, ${iconColor} 60%, color-mix(in srgb, ${iconColor} 78%, black) 100%)`,
              boxShadow: `0 8px 18px -6px color-mix(in srgb, ${iconColor} 55%, transparent)`,
            }}
          >
            <Icon className="w-5 h-5 text-white drop-shadow-sm" />
          </div>
          <h1 className="mt-2.5 text-sm font-bold tracking-tight leading-tight" style={{ color: iconColor }}>{heading}</h1>
        </div>
      </div>

      {loading ? (
        <div className="relative mt-4 space-y-3" aria-label="Loading KPI">
          <div className="kpi-skeleton h-10 w-2/5 rounded-lg" />
          <div className="kpi-skeleton h-10 w-3/5 rounded-lg" />
        </div>
      ) : (
        <div className="relative mt-3">
          <div className="text-[27px] font-extrabold tracking-tight leading-none" style={{ color: `color-mix(in srgb, ${iconColor} 90%, black)` }}>
            {value} <span className="text-sm font-semibold align-middle">{subtitle5}</span>
          </div>
          {subtitle4 && <div className="text-xs mt-1 opacity-60" style={{ color: iconColor }}>Total: {subtitle4} </div>}
          <div className="text-[13px] font-semibold mt-1.5" style={{ color: iconColor }}>{title}</div>
          <div className="text-[11px] mt-0.5 opacity-55" style={{ color: iconColor }}>{subtitle}</div>
          {subtitle2 && <div className="text-[11px] mt-0.5 opacity-55" style={{ color: iconColor }}>{subtitle2}</div>}
          {/* Deliberately heavier than the muted subtitles above it: this line
              carries a breakdown, not a footnote. The pill sets it apart. */}
          {subtitle3 && (
            <div
              className="inline-flex items-center text-[11px] font-semibold mt-2 px-2 py-0.5 rounded-full"
              style={{ color: iconColor, background: `color-mix(in srgb, ${iconColor} 12%, transparent)` }}
            >
              {subtitle3}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
