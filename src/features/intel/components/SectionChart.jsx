import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { formatNumber } from "@/lib/format";

// Same palette as the Executive Overview lines, extended for more series.
const LINE_COLORS = ["#00457F", "#C24D05", "#9A3D08", "#0E7490"];

/** `lines` (x + series) and `bars` (x + y) sections — portal chartHtml (intel.html:430). */
export default function SectionChart({ section }) {
  const rows = section.rows ?? [];
  const x = section.x ?? "date";
  const header = (
    <div className="px-5 py-3 border-b border-gray-100">
      <span className="text-sm font-semibold text-gray-700">{section.title}</span>
    </div>
  );
  if (!rows.length) {
    return (
      <div className="card">
        {header}
        <div className="px-5 py-8 text-center text-sm text-gray-400">No data.</div>
      </div>
    );
  }
  const axis = { tick: { fontSize: 11, fill: "#94a3b8" }, axisLine: false, tickLine: false };
  return (
    <div className="card">
      {header}
      <div className="p-4">
        <ResponsiveContainer width="100%" height={300}>
          {section.type === "bars" ? (
            <BarChart data={rows} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey={x} {...axis} />
              <YAxis {...axis} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatNumber(v), section.y]} />
              <Bar dataKey={section.y} fill={LINE_COLORS[0]} radius={[4, 4, 0, 0]} maxBarSize={60}>
                <LabelList dataKey={section.y} position="top" formatter={(v) => formatNumber(v)}
                           style={{ fontSize: 11, fill: "#334155" }} />
              </Bar>
            </BarChart>
          ) : (
            <LineChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey={x} {...axis} />
              <YAxis {...axis} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [formatNumber(v), name]} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              {(section.series ?? []).map(([key, label], i) => (
                <Line key={key} type="monotone" dataKey={key} name={label}
                      stroke={LINE_COLORS[i % LINE_COLORS.length]} strokeWidth={2.5} dot={{ r: 3 }} />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {section.note && (
        <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">{section.note}</div>
      )}
    </div>
  );
}
