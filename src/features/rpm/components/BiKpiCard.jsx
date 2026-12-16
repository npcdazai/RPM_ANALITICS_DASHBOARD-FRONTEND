import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, ExternalLink, Info, Minus } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area } from "recharts";
import { RPM } from "@/features/rpm/theme";

/**
 * Enterprise BI KPI card (§3, §14, §16):
 * - Delta badge (actual vs previous baseline)
 * - Optional inline sparkline over daily series
 * - Explicit metric formula tooltip
 * - Honest Unavailable dashed state (never shows 0 for unsupported upstream data)
 * - Drill-down navigation via `to` or `onClick`
 */
export default function BiKpiCard({
  label,
  value,
  sub,
  delta,
  icon: Icon,
  sparkData,
  sparkKey,
  sparkColor = RPM.disbursals,
  definition,
  unavailable = false,
  unavailableReason,
  to,
  onClick,
}) {
  const showDelta = !unavailable && delta && delta.change !== null && delta.change !== undefined;
  const flat = showDelta && delta.change === 0;
  const good = showDelta && delta.better === true;
  const bad = showDelta && delta.better === false;
  const Arrow = flat ? Minus : (delta?.change > 0 ? ArrowUpRight : ArrowDownRight);

  const clickable = Boolean(to || onClick);

  const inner = (
    <div
      className={`rounded-2xl p-4 h-full flex flex-col justify-between transition-all ${
        unavailable
          ? "bg-white/70 border border-dashed border-amber-300 text-gray-600"
          : "bg-white border border-primary-100 shadow-sm hover:shadow-md"
      } ${clickable ? "cursor-pointer hover:border-primary-400" : ""}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide truncate">
              {label}
            </span>
            {definition && (
              <span title={definition} className="text-gray-400 hover:text-primary-700 cursor-help shrink-0">
                <Info className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
          {Icon && <Icon className="w-4 h-4 text-primary-500 shrink-0" />}
        </div>

        {unavailable ? (
          <div className="mt-2">
            <p className="text-sm font-semibold text-amber-800">Unavailable</p>
            <p className="text-[11px] text-gray-500 mt-1 leading-snug">{unavailableReason || "Not supported by upstream data."}</p>
          </div>
        ) : (
          <>
            <p className="text-2xl font-bold text-gray-900 mt-1.5 truncate">{value}</p>
            {sub && <p className="text-xs text-gray-500 mt-0.5 truncate">{sub}</p>}
          </>
        )}
      </div>

      {!unavailable && sparkData && sparkKey && sparkData.length > 1 && (
        <div className="h-9 mt-2 -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData}>
              <Area
                type="monotone"
                dataKey={sparkKey}
                stroke={sparkColor}
                fill={sparkColor}
                fillOpacity={0.14}
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {!unavailable && (showDelta || clickable) && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {showDelta ? (
            <span
              title={`Prior baseline: ${delta.previous}`}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold rounded-lg px-2 py-0.5 ${
                good ? "bg-green-50 text-green-700"
                  : bad ? "bg-red-50 text-red-700"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              <Arrow className="w-3 h-3" />
              {delta.change > 0 ? "+" : ""}{delta.change}{delta.unit}
            </span>
          ) : <span />}

          {clickable && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary-700">
              Drill down <ExternalLink className="w-3 h-3" />
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (to) return <Link to={to} className="block h-full">{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className="block w-full h-full text-left">{inner}</button>;
  return inner;
}
